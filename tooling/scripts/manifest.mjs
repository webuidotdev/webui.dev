#!/usr/bin/env node
// Generates element metadata from every packages/elements/<tag>/schema.ts:
//   tooling/generated/custom-elements.json        Custom Elements Manifest 2.1
//   tooling/generated/tags.json                   ["sheet-view", …] (exact isCustomElement list)
//   tooling/generated/vscode.html-custom-data.json, vscode.css-custom-data.json
//   tooling/generated/web-types.json              JetBrains
//   tooling/generated/jsx.d.ts                    JSX / React 19 typings
//   tooling/generated/vue.d.ts                    Vue GlobalComponents, one entry per tag
//   tooling/generated/svelte.d.ts                 Svelte (4 and 5) element props and events
//   (Solid's JSX is augmented in jsx.d.ts, from the same generator as React's)
//
// Schemas load through Vite's ssrLoadModule. `@ui/core` is replaced by a stub whose
// defineElement() only returns the schema, so no element runtime (DOM, Vue app, SFC) runs
// in Node; the component stays a lazy import that is never called.
//
// Options: --out <dir> (default tooling/generated), --template (also include
// packages/elements/_template, to exercise the pipeline).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { discoverElements, elementsDir, generatedDir, pascal, root } from './lib/elements.mjs'
import { manifest } from './lib/manifest.mjs'

const { values: options } = parseArgs({
  options: {
    out: { type: 'string', default: generatedDir },
    template: { type: 'boolean', default: false },
    // Fail on the first element whose schema doesn't load. CI always runs strict; locally a
    // half-written element (for example one being built by another agent) is skipped with a warning.
    strict: { type: 'boolean', default: Boolean(process.env.CI) },
    quiet: { type: 'boolean', default: false },
  },
})
const out = resolve(options.out)
const log = (message) => options.quiet || console.log(message)

const elements = discoverElements()
if (options.template) {
  const dir = join(elementsDir, '_template')
  elements.push({ tag: 'example-element', name: 'ExampleElement', dir, schema: join(dir, 'schema.ts') })
}

/** Stub for `@ui/core` (and its subpaths): defineElement() returns a class that only carries the schema. */
function coreStub() {
  const prefix = '\0ui-core-stub:'
  const importedNames = (file, specifier) => {
    const names = new Set()
    const source = readFileSync(file.split('?')[0], 'utf8')
    for (const [, list, from] of source.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g)) {
      if (from !== specifier) continue
      for (const item of list.split(',')) {
        const name = item.trim()
        if (name && !name.startsWith('type ')) names.add(name.split(/\s+as\s+/)[0].trim())
      }
    }
    names.delete('defineElement')
    return [...names].filter((name) => /^[A-Za-z_$][\w$]*$/.test(name))
  }
  return {
    name: 'ui:core-stub',
    enforce: 'pre',
    resolveId(source, importer) {
      if (source !== '@ui/core' && !source.startsWith('@ui/core/')) return null
      return prefix + (importer ? importedNames(importer, source).join(',') : '')
    },
    load(id) {
      if (!id.startsWith(prefix)) return null
      const others = id.slice(prefix.length).split(',').filter(Boolean)
      return [
        'export function defineElement(schema) {',
        '  const Element = class {}',
        "  Object.defineProperties(Element, { tag: { value: schema.tag }, schema: { value: schema } })",
        '  return Element',
        '}',
        // Anything else a schema imports from @ui/core is inert at manifest time.
        ...others.map((name) => `export const ${name} = () => undefined`),
      ].join('\n')
    },
  }
}

async function loadSchemas() {
  if (elements.length === 0) return []
  const { createServer } = await import('vite')
  const server = await createServer({
    root: elementsDir,
    configFile: false,
    logLevel: 'warn',
    appType: 'custom',
    plugins: [coreStub()],
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
  })
  try {
    const loaded = []
    for (const element of elements) {
      try {
        const module = await server.ssrLoadModule(element.schema)
        const exported = module[element.name] ?? Object.values(module).find((value) => value?.schema?.tag)
        const schema = exported?.schema
        if (!schema?.tag) throw new Error(`${relative(root, element.schema)} must export ${element.name} = defineElement({ … }).`)
        if (schema.tag !== element.tag) throw new Error(`${relative(root, element.schema)}: tag "${schema.tag}" doesn't match its folder "${element.tag}".`)
        loaded.push({ tag: schema.tag, name: pascal(schema.tag), schema, source: readFileSync(element.schema, 'utf8') })
      } catch (error) {
        if (options.strict) throw error
        console.warn(`manifest: skipped <${element.tag}>: ${error instanceof Error ? error.message.split('\n')[0] : error}`)
      }
    }
    return loaded
  } finally {
    await server.close()
  }
}

const write = (file, content) => {
  writeFileSync(join(out, file), typeof content === 'string' ? content : `${JSON.stringify(content, null, 2)}\n`)
  log(`  ${relative(root, join(out, file))}`)
}

const entries = await loadSchemas()
const cem = manifest(entries)
mkdirSync(out, { recursive: true })
log(`manifest: ${entries.length} element${entries.length === 1 ? '' : 's'}${entries.length ? ` (${entries.map((entry) => entry.tag).join(', ')})` : ''}`)

write('custom-elements.json', cem)
write('tags.json', entries.map((entry) => entry.tag))

// Editor and framework data, generated from the manifest by the wc-toolkit family.
const [vscode, jetbrains, jsx, vuejs, svelte] = await Promise.all([
  import('custom-element-vs-code-integration'),
  import('custom-element-jet-brains-integration'),
  import('@wc-toolkit/jsx-types'),
  import('@wc-toolkit/vuejs-types'),
  import('@wc-toolkit/svelte-types'),
])
const docsUrl = (tag) => `https://webui.dev/elements/${tag}`
const quiet = { hideLogs: true }

const pkg = JSON.parse(readFileSync(join(root, 'packages/ui/package.json'), 'utf8'))
const reformat = (json) => JSON.parse(json)

write('vscode.html-custom-data.json', reformat(vscode.getVsCodeHtmlCustomData(cem, { ...quiet, referencesTemplate: (_, tag) => [{ name: 'Documentation', url: docsUrl(tag) }] })))
write('vscode.css-custom-data.json', reformat(vscode.getVsCodeCssCustomData(cem, quiet)))
write('web-types.json', {
  ...reformat(jetbrains.getWebTypesData(cem, { ...quiet, packageJson: false, referenceTemplate: (_, tag) => ({ name: 'Documentation', url: docsUrl(tag) }) })),
  name: pkg.name,
  version: pkg.version,
})

// Types reference the classes the package build publishes next to them: dist/elements/<tag>.js.
const typesOptions = {
  // An empty file name returns the types without the generators writing files of their own.
  fileName: '',
  componentTypePath: (_, tag) => `./elements/${tag}.js`,
  useCemTypes: true,
  stronglyTypedEvents: true,
  skip: entries.length === 0,
}
// The generators import every type name they meet (even DOM globals like ToggleEvent) from the
// element module; the element modules export only their class.
const classes = new Set(entries.map((entry) => entry.name))
const onlyClasses = (code) =>
  code.replace(/import type \{([^}]*)\} from "(\.\/elements\/[^"]+)";/g, (_, names, path) => {
    const kept = names.split(',').map((name) => name.trim()).filter((name) => classes.has(name))
    return kept.length ? `import type { ${kept.join(', ')} } from "${path}";` : ''
  })
write('jsx.d.ts', onlyClasses(jsx.generateJsxTypes(cem, typesOptions) ?? 'export {}\n'))
write('vue.d.ts', onlyClasses(vuejs.generateVuejsTypes(cem, typesOptions) ?? 'export {}\n'))
write('svelte.d.ts', onlyClasses(svelte.generateSvelteTypes(cem, { ...typesOptions, includeModernEventHandlers: true }) ?? 'export {}\n'))
