#!/usr/bin/env node
// Builds the published package `webui.dev` into packages/ui/dist:
//
//   dist/                     npm build: vue, motion, @dnd-kit and the polyfills stay external
//     index.js, elements.js     barrel: classes, `elements`, `tags`, `define()`
//     elements/<tag>.js         one class module per element (side-effect free)
//     elements/<tag>.define.js  `webui.dev/<tag>`: defines the element
//     all.js, autoloader.js     define everything / lazily as tags appear
//     transitions.js, hotkeys.js, tools.js, polyfills.js   @ui/core modules
//     chunks/                   shared code and lazily loaded element behavior
//     *.d.ts                    types (elements generated from the manifest)
//   dist/development/         the same entries with development checks, for the `development` condition
//   dist/cdn/                 CDN build: dependencies bundled into shared lazy chunks (vue, motion, dnd)
//   dist/css/                 @ui/css output
//   dist/cli/                 the `ui` command (@ui/cli)
//   dist/starters/            the rendered starters, so `ui new` works offline (starters/<template>/<flavor>)
//   dist/nuxt/                the Nuxt module (@ui/nuxt)
//   dist/custom-elements.json, tags.json, web-types.json, vscode.*.json, jsx.d.ts, vue.d.ts
//
// Everything is discovered: elements from packages/elements/*, modules from @ui/core's
// exports. With no elements the build still succeeds (modules, autoloader, CSS, metadata).
// --strict (default in CI) fails when a part is missing instead of warning.
import { spawnSync } from 'node:child_process'
import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, relative } from 'node:path'
import { parseArgs } from 'node:util'
import { gzipSync } from 'node:zlib'
import { buildableElements, generatedDir, root } from '../../../tooling/scripts/lib/elements.mjs'
import { coreModules, libraryEntries, packageDir, publishedSpecifier, virtualModules } from './lib/entries.mjs'
import { stripSchemaDocs } from './lib/schema-docs.mjs'
import { manifestDeclarations } from './lib/types.mjs'

const { values: options } = parseArgs({
  options: {
    strict: { type: 'boolean', default: Boolean(process.env.CI) },
    // Rebuild @ui/css and @ui/cli even when their dist exists.
    fresh: { type: 'boolean', default: false },
    // Also build packages/elements/_template, to exercise the element pipeline. Never publish it.
    template: { type: 'boolean', default: false },
  },
})

const dist = join(packageDir, 'dist')
const pkg = JSON.parse(readFileSync(join(packageDir, 'package.json'), 'utf8'))
const problems = []
const log = {
  info: (message) => console.log(message),
  warn: (message) => {
    problems.push(message)
    console.warn(`  ! ${message}`)
  },
}
const rel = (path) => relative(root, path)

async function step(name, task) {
  const start = performance.now()
  console.log(`webui.dev · ${name}`)
  await task()
  console.log(`  done in ${Math.round(performance.now() - start)} ms`)
}

function run(command, args, cwd = root) {
  const result = spawnSync(command, args, { cwd, stdio: 'inherit', env: process.env })
  return result.status === 0
}

/** Builds a workspace package (and its workspace dependencies) when its output is missing. */
function ensureBuilt(name, output) {
  if (existsSync(output) && !options.fresh) return true
  console.log(`  building ${name} first`)
  run('pnpm', ['--filter', `${name}...`, '--sort', 'run', 'build'])
  if (existsSync(output)) return true
  log.warn(`${name} has no build output at ${rel(output)}.`)
  return false
}

const elements = buildableElements(log)
if (options.template) {
  const dir = join(root, 'packages/elements/_template')
  elements.push({ tag: 'example-element', name: 'ExampleElement', dir, schema: join(dir, 'schema.ts'), index: join(dir, 'index.ts'), define: join(dir, 'define.ts') })
}
const modules = coreModules(log)
const entries = libraryEntries(elements, modules)
// Runtime dependencies stay external in the npm build, so apps dedupe them.
const dependencies = Object.keys({ ...pkg.dependencies, ...pkg.peerDependencies })
const external = (id) => dependencies.some((name) => id === name || id.startsWith(`${name}/`))

const [{ build: vite }, { default: vue }, { build: tsdown }] = await Promise.all([
  import('vite'),
  import('@vitejs/plugin-vue'),
  import('tsdown'),
])

/** One Vite library build of every entry. */
async function library({ outDir, mode, cdn = false }) {
  const production = mode !== 'development'
  const stripped = { schemas: 0, descriptions: 0, css: 0 }
  const vueFlags = { __VUE_OPTIONS_API__: 'false', __VUE_PROD_DEVTOOLS__: 'false', __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false' }
  const result = await vite({
    configFile: false,
    root: packageDir,
    mode,
    logLevel: 'warn',
    publicDir: false,
    plugins: [
      vue(),
      virtualModules(elements),
      // Production bundles drop schema descriptions and CSS comments; the manifest and docs read
      // the sources (scripts/lib/schema-docs.mjs). The development build keeps them.
      production &&
        stripSchemaDocs((_, stats) => {
          stripped.schemas += 1
          stripped.descriptions += stats.descriptions
          stripped.css += stats.css
        }),
    ],
    define: {
      // `vite build` is always production for import.meta.env; the development build flips it.
      'import.meta.env.DEV': JSON.stringify(mode === 'development'),
      'import.meta.env.PROD': JSON.stringify(mode !== 'development'),
      ...(cdn && { 'process.env.NODE_ENV': '"production"', ...vueFlags }),
    },
    build: {
      outDir,
      emptyOutDir: false,
      target: 'es2024',
      minify: cdn ? 'oxc' : false,
      // `?inline` mechanics CSS ships as a string: minified in production (comments are docs).
      cssMinify: production ? 'lightningcss' : false,
      sourcemap: false,
      reportCompressedSize: false,
      copyPublicDir: false,
      lib: { entry: entries, formats: ['es'], fileName: (_, name) => `${name}.js` },
      rolldownOptions: {
        external: cdn ? [] : external,
        // Vue, Motion and dnd kit have no import side effects: an unused import of them is dropped
        // instead of surviving as `import "vue"`. The polyfill packages keep theirs.
        treeshake: { moduleSideEffects: [{ test: /^(vue|motion|@dnd-kit\/)/, external: true, sideEffects: false }] },
        output: {
          chunkFileNames: 'chunks/[name]-[hash].js',
          ...(cdn && {
            // Browsers load the CDN files as they are: minify whitespace too, which Vite skips for
            // ES libraries to keep pure annotations for bundlers. License comments stay.
            minify: true,
            comments: { legal: true, annotation: false, jsdoc: false },
            // Shared, cacheable chunks; each loads only when an element needs it. `runtime` is the
            // element class machinery of @ui/core (controllers stay with the elements that use them).
            codeSplitting: {
              groups: [
                { name: 'vue', test: /[\\/]node_modules[\\/](?:vue|@vue[\\/][^\\/]+)[\\/]/ },
                { name: 'motion', test: /[\\/]node_modules[\\/](?:motion|motion-dom|motion-utils|framer-motion)[\\/]/ },
                { name: 'dnd', test: /[\\/]node_modules[\\/]@dnd-kit[\\/]/ },
                { name: 'runtime', test: /[\\/]packages[\\/]core[\\/]src[\\/](?:define-element|context|schema|activation|dom|events|forms|dev)\.ts$/ },
              ],
            },
          }),
        },
      },
    },
  })
  const output = [result].flat().flatMap((item) => item.output ?? [])
  const styles = output.filter((file) => file.fileName.endsWith('.css'))
  if (styles.length) log.warn(`element code emitted CSS (${styles.map((file) => file.fileName).join(', ')}): behavior must stay headless, move it to a skin.`)
  if (production) console.log(`  schemas: ${stripped.descriptions} descriptions and ${stripped.css} CSS strings stripped from ${stripped.schemas}`)
  return output
}

/** Declaration files for the hand-written and @ui/core modules, bundled one per entry. */
async function declarations(entry, tsconfig) {
  if (Object.keys(entry).length === 0) return
  await tsdown({
    config: false,
    cwd: packageDir,
    entry,
    outDir: dist,
    format: 'esm',
    platform: 'browser',
    dts: { emitDtsOnly: true, tsconfig },
    deps: { neverBundle: [/^vue(\/|$)/, /^motion/, /^@dnd-kit\//, /^virtual:/] },
    clean: false,
    logLevel: 'warn',
  })
}

rmSync(dist, { recursive: true, force: true })
mkdirSync(dist, { recursive: true })

await step('metadata', () => {
  const args = [join(root, 'tooling/scripts/manifest.mjs'), '--quiet', ...(options.template ? ['--template'] : [])]
  if (!run(process.execPath, args)) throw new Error('manifest generation failed')
  console.log(`  ${elements.length} element${elements.length === 1 ? '' : 's'}${elements.length ? `: ${elements.map((element) => element.tag).join(', ')}` : ''}`)
})

await step('npm build', () => library({ outDir: dist, mode: 'production' }))
await step('npm build (development)', () => library({ outDir: join(dist, 'development'), mode: 'development' }))

await step('cdn build', async () => {
  const output = await library({ outDir: join(dist, 'cdn'), mode: 'production', cdn: true })
  // The module graph of the CDN build, for the per-element size budgets (tooling/scripts/size.mjs).
  // Sources are repository paths; dependencies and virtual modules are left out.
  const source = (id) => (id && !id.startsWith('\0') && !id.includes('/node_modules/') && id.startsWith(root) ? rel(id.split('?')[0]) : null)
  const chunks = Object.fromEntries(
    output
      .filter((file) => file.type === 'chunk')
      .map((chunk) => [
        chunk.fileName,
        {
          name: chunk.name,
          entry: chunk.isEntry,
          // The workspace module a lazy chunk was split at (`import('./fallback')`), and every
          // workspace module inside the chunk: tooling/scripts/size.mjs classifies chunks by source.
          facade: source(chunk.facadeModuleId),
          modules: chunk.moduleIds.map(source).filter(Boolean),
          imports: chunk.imports,
          dynamicImports: chunk.dynamicImports,
          bytes: gzipSync(chunk.code).length,
        },
      ]),
  )
  mkdirSync(generatedDir, { recursive: true })
  writeFileSync(join(generatedDir, 'cdn-graph.json'), `${JSON.stringify({ elements: elements.map((element) => element.tag), chunks }, null, 2)}\n`)
})

await step('types', async () => {
  const manifest = JSON.parse(readFileSync(join(generatedDir, 'custom-elements.json'), 'utf8'))
  for (const [file, content] of manifestDeclarations(manifest)) {
    mkdirSync(dirname(join(dist, file)), { recursive: true })
    writeFileSync(join(dist, file), content)
  }
  await declarations({ autoloader: 'src/autoloader.ts', all: 'src/all.ts' }, join(packageDir, 'tsconfig.json'))
  await declarations(modules, join(root, 'packages/core/tsconfig.json'))
})

await step('css', () => {
  const source = join(root, 'packages/css/dist')
  if (ensureBuilt('@ui/css', source)) cpSync(source, join(dist, 'css'), { recursive: true })
})

await step('cli', () => {
  const source = join(root, 'packages/cli/dist')
  if (!ensureBuilt('@ui/cli', source)) return
  cpSync(source, join(dist, 'cli'), { recursive: true })
  const bin = join(dist, 'cli/index.mjs')
  if (!existsSync(bin)) return log.warn('@ui/cli has no dist/index.mjs for the `ui` bin.')
  const code = readFileSync(bin, 'utf8')
  if (!code.startsWith('#!')) writeFileSync(bin, `#!/usr/bin/env node\n${code}`)
  chmodSync(bin, 0o755)
})

await step('starters', () => {
  // `ui new` looks for starters/<template>/<flavor> next to the CLI (dist/cli → dist/starters) and
  // uses them instead of the registry, so projects work offline and match the CLI version.
  // starters/src and starters/scripts only generate them.
  const source = join(root, 'starters')
  const local = new Set(['node_modules', 'dist', '.nuxt', '.output', '.data', '.DS_Store'])
  const starters = readdirSync(source, { withFileTypes: true })
    .filter((template) => template.isDirectory() && !['src', 'scripts'].includes(template.name))
    .flatMap((template) =>
      readdirSync(join(source, template.name), { withFileTypes: true })
        .filter((flavor) => flavor.isDirectory() && existsSync(join(source, template.name, flavor.name, 'README.md')))
        .map((flavor) => `${template.name}/${flavor.name}`),
    )
  if (!starters.length) return log.warn('starters/ has no rendered starters: run `node starters/scripts/build.mjs`.')
  for (const starter of starters) {
    cpSync(join(source, starter), join(dist, 'starters', starter), { recursive: true, filter: (path) => !local.has(basename(path)) })
  }
  console.log(`  ${starters.length} starters: ${starters.join(', ')}`)
})

await step('nuxt module', async () => {
  const nuxtDir = join(root, 'packages/nuxt')
  const module = join(nuxtDir, 'src/module.ts')
  if (!existsSync(module)) return log.warn('@ui/nuxt has no src/module.ts yet: webui.dev/nuxt is left out.')
  const runtime = join(nuxtDir, 'src/runtime')
  const runtimeFiles = existsSync(runtime)
    ? readdirSync(runtime, { recursive: true }).filter((file) => /\.(ts|js|mjs)$/.test(file) && !file.endsWith('.d.ts'))
    : []
  // `@ui/*` workspace specifiers become the published subpaths (webui.dev/css, webui.dev/autoloader, …):
  // imports, and string literals such as `nuxt.options.css.push('@ui/css')`.
  const published = {
    name: 'ui:published-specifiers',
    resolveId(source) {
      const id = publishedSpecifier(source)
      return id ? { id, external: true } : null
    },
    renderChunk(code) {
      const next = code.replace(/(["'`])(@ui\/[\w./-]+)\1/g, (match, quote, specifier) => {
        const id = publishedSpecifier(specifier)
        return id ? `${quote}${id}${quote}` : match
      })
      return next === code ? null : { code: next, map: null }
    },
  }
  const shared = {
    config: false,
    cwd: nuxtDir,
    format: 'esm',
    platform: 'node',
    target: 'node20',
    clean: false,
    logLevel: 'warn',
    fixedExtension: true,
    plugins: [published],
    deps: { neverBundle: [/^@nuxt\//, /^nuxt(\/|$)/, /^#/, /^vue(\/|$)/, /^webui\.dev(\/|$)/, /^pathe$/, /^defu$/] },
  }
  const tsconfig = existsSync(join(nuxtDir, 'tsconfig.json')) ? join(nuxtDir, 'tsconfig.json') : undefined
  await tsdown({ ...shared, entry: { module: 'src/module.ts' }, outDir: join(dist, 'nuxt'), dts: tsconfig ? { tsconfig } : true })
  if (runtimeFiles.length) {
    // Runtime files ship unbundled: Nuxt transpiles and bundles them in the app.
    await tsdown({
      ...shared,
      platform: 'browser',
      entry: Object.fromEntries(runtimeFiles.map((file) => [file.replace(/\.(ts|js|mjs)$/, ''), join('src/runtime', file)])),
      outDir: join(dist, 'nuxt/runtime'),
      unbundle: true,
      dts: tsconfig ? { tsconfig } : true,
    })
  }
})

await step('metadata files', () => {
  for (const file of ['custom-elements.json', 'tags.json', 'web-types.json', 'vscode.html-custom-data.json', 'vscode.css-custom-data.json', 'jsx.d.ts', 'vue.d.ts']) {
    const source = join(generatedDir, file)
    if (existsSync(source)) cpSync(source, join(dist, file))
    else log.warn(`tooling/generated/${file} is missing.`)
  }
})

await step('check', () => {
  // Every export target exists (patterns: at least one match when there are elements).
  const targets = new Set()
  const collect = (value) => {
    if (typeof value === 'string') targets.add(value)
    else if (value && typeof value === 'object') Object.values(value).forEach(collect)
  }
  collect(pkg.exports)
  for (const field of ['main', 'module', 'types', 'customElements', 'web-types', 'unpkg', 'jsdelivr']) collect(pkg[field])
  collect(pkg.bin)
  for (const target of targets) {
    if (target.includes('*')) {
      const [before, after] = target.split('*')
      const folder = join(packageDir, before.slice(0, before.lastIndexOf('/') + 1))
      const prefix = before.slice(before.lastIndexOf('/') + 1)
      const matches = existsSync(folder) && readdirSync(folder).some((file) => file.startsWith(prefix) && file.endsWith(after))
      if (!matches && elements.length) log.warn(`no file matches the export pattern ${target}`)
    } else if (!existsSync(join(packageDir, target))) {
      log.warn(`export target ${target} doesn't exist`)
    }
  }
})

// Summary: gzip sizes of the CDN entries.
const cdn = join(dist, 'cdn')
const sizes = readdirSync(cdn, { recursive: true })
  .filter((file) => file.endsWith('.js') && statSync(join(cdn, file)).isFile())
  .map((file) => [file, gzipSync(readFileSync(join(cdn, file))).length])
  .toSorted(([a], [b]) => a.localeCompare(b))
console.log('webui.dev · cdn (gzip)')
for (const [file, size] of sizes) console.log(`  ${`${(size / 1000).toFixed(2)} kB`.padStart(9)}  cdn/${file}`)

if (problems.length) {
  console.warn(`\nwebui.dev built with ${problems.length} warning${problems.length === 1 ? '' : 's'}:\n${problems.map((problem) => `  - ${problem}`).join('\n')}`)
  if (options.strict) {
    console.error('Failing because --strict is on (CI).')
    process.exitCode = 1
  }
} else {
  console.log('\nwebui.dev built.')
}
