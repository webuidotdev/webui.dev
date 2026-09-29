#!/usr/bin/env node
// Builds @ui/css with Lightning CSS into dist/:
//
//   index.css, index.min.css   everything in layer order: tokens, reset, base, layouts,
//                              components, skins, utilities (themes stay separate)
//   reset.css, base.css, layouts.css, utilities.css, components/<name>.css, skins/<tag>.css
//                              one output per source, for per-file imports
//   tokens.css, themes/<name>.css
//                              from @ui/tokens (its build runs first when dist is missing)
//
// Every output starts with the layer order statement from docs/contracts/tokens.md, so any
// subset imported in any order cascades the same. The components and skins sections of
// src/index.css are generated from their folders (skins starting with "_" are templates and
// skipped); a skin with a style rule outside @layer ui.skins fails the build.
//
//   node scripts/build.mjs           sync src/index.css, then build
//   node scripts/build.mjs --check   fail when src/index.css is stale; writes nothing
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { gzipSync } from 'node:zlib'
import { bundleAsync } from 'lightningcss'
import { glob } from 'tinyglobby'

const { values: options } = parseArgs({ options: { check: { type: 'boolean', default: false } } })

const packageDir = resolve(import.meta.dirname, '..')
const srcDir = join(packageDir, 'src')
const distDir = join(packageDir, 'dist')
const indexFile = join(srcDir, 'index.css')
const tokensDir = resolve(packageDir, '../tokens')
const tokensDist = join(tokensDir, 'dist')

const LAYERS = ['ui.reset', 'ui.tokens', 'ui.base', 'ui.layouts', 'ui.components', 'ui.skins', 'ui.utilities', 'ui.mechanics']
const LAYER_ORDER = `@layer ${LAYERS.join(', ')};`

// The support floor: current Chromium, Firefox and Safari plus iOS 18 (the legacy path).
// Everything the sources use natively ships at these versions, so nothing is lowered
// (nesting, light-dark(), logical properties, oklch() stay as written); Lightning CSS only
// adds the vendor prefixes these engines still need (-webkit-user-select, text-size-adjust).
const version = (major, minor = 0) => (major << 16) | (minor << 8)
const targets = {
  chrome: version(123),
  edge: version(123),
  firefox: version(128),
  safari: version(18),
  ios_saf: version(18),
}

const rel = (path) => relative(packageDir, path)
const kB = (bytes) => `${(bytes / 1024).toFixed(1)} kB`

/** The generated sections of src/index.css: one @import per file, sorted. */
async function sections() {
  const components = (await glob('components/*.css', { cwd: srcDir })).toSorted()
  const skins = (await glob('skins/*.css', { cwd: srcDir, ignore: ['skins/_*'] })).toSorted()
  return { components, skins }
}

function renderSection(name, files) {
  return [`/* ${name}: generated */`, ...files.map((file) => `@import "./${file}";`), `/* end ${name} */`].join('\n')
}

/** src/index.css with its generated sections brought up to date. */
function syncedIndex(source, lists) {
  let next = source
  for (const [name, files] of Object.entries(lists)) {
    const markers = new RegExp(String.raw`/\* ${name}: generated \*/[\s\S]*?/\* end ${name} \*/`)
    if (!markers.test(next)) throw new Error(`src/index.css lost its "${name}" markers (/* ${name}: generated */ … /* end ${name} */).`)
    next = next.replace(markers, renderSection(name, files))
  }
  if (!next.startsWith(LAYER_ORDER)) throw new Error(`src/index.css must start with the layer order statement:\n  ${LAYER_ORDER}`)
  return next
}

/** Drops the layer statements Lightning CSS emits (it splits them) and puts the contract's first. */
function withLayerOrder(code) {
  const known = new Set(LAYERS)
  const body = code.replace(/@layer\s+([\w.-]+(?:\s*,\s*[\w.-]+)*)\s*;\s*/g, (statement, names) =>
    names.split(',').every((name) => known.has(name.trim())) ? '' : statement,
  )
  return `${LAYER_ORDER}\n${body.trimStart()}`
}

/** Resolves @ui/tokens/* to the tokens build; everything else is relative to the importer. */
const resolver = {
  resolve(specifier, from) {
    if (specifier.startsWith('@ui/tokens/')) return join(tokensDist, specifier.slice('@ui/tokens/'.length))
    if (/^[a-z]+:/i.test(specifier)) return { external: specifier }
    return resolve(dirname(from), specifier)
  },
}

/** Style rules outside @layer ui.skins would beat every layer; skins must stay inside it. */
function skinGuard(file, problems) {
  const allowed = new Set(['layer-block', 'layer-statement', 'property', 'keyframes', 'ignored'])
  return {
    StyleSheet(sheet) {
      for (const rule of sheet.rules) {
        const layer = rule.type === 'layer-block' ? (rule.value.name ?? []).join('.') : null
        if (!allowed.has(rule.type) || (layer !== null && layer !== 'ui.skins')) {
          problems.push(`${rel(file)}: a top-level ${rule.type}${layer ? ` "${layer}"` : ''} rule; put every style rule inside @layer ui.skins { … }.`)
        }
      }
    },
  }
}

async function bundle(file, { minify = false, visitor } = {}) {
  try {
    const { code, warnings } = await bundleAsync({ filename: file, minify, targets, resolver, visitor, errorRecovery: false })
    for (const warning of warnings) console.warn(`  ! ${rel(file)}: ${warning.message}`)
    const css = code.toString()
    if (/@import\b/.test(css)) throw new Error(`${rel(file)}: an @import was left unresolved.`)
    return withLayerOrder(css)
  } catch (error) {
    const where = error.fileName ? `${relative(packageDir, error.fileName)}:${error.loc?.line ?? '?'}:${error.loc?.column ?? '?'}` : rel(file)
    throw new Error(`${where}: ${error.message}`, { cause: error })
  }
}

function write(path, css) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, css.endsWith('\n') ? css : `${css}\n`)
}

async function main() {
  // ---------------------------------------------------------------------------- src/index.css

  const lists = await sections()
  const source = readFileSync(indexFile, 'utf8')
  const synced = syncedIndex(source, lists)

  if (options.check) {
    if (synced !== source) throw new Error('src/index.css is stale: run `node packages/css/scripts/build.mjs` and commit the result.')
    console.log(`src/index.css is in sync (${lists.components.length} components, ${lists.skins.length} skins).`)
    return
  }

  if (synced !== source) {
    writeFileSync(indexFile, synced)
    console.log('Updated the generated sections of src/index.css.')
  }

  // ---------------------------------------------------------------------------- tokens

  if (!existsSync(join(tokensDist, 'tokens.css'))) {
    console.log('Building @ui/tokens first (no dist yet).')
    const result = spawnSync(process.execPath, [join(tokensDir, 'scripts/build.mjs')], { stdio: 'inherit' })
    if (result.status !== 0) throw new Error('The @ui/tokens build failed.')
  }

  // ---------------------------------------------------------------------------- build

  rmSync(distDir, { recursive: true, force: true })
  const outputs = []
  const emit = (path, css) => {
    write(path, css)
    outputs.push({ path, bytes: Buffer.byteLength(css) })
  }

  const problems = []
  const perFile = ['reset.css', 'base.css', 'layouts.css', 'utilities.css', ...lists.components]
  for (const file of perFile) emit(join(distDir, file), await bundle(join(srcDir, file)))
  for (const file of lists.skins) {
    const path = join(srcDir, file)
    emit(join(distDir, file), await bundle(path, { visitor: skinGuard(path, problems) }))
  }
  if (problems.length) throw new Error(`Skins outside their layer:\n  ${problems.join('\n  ')}`)

  const tokenFiles = ['tokens.css', ...(await glob('themes/*.css', { cwd: tokensDist })).toSorted()]
  for (const file of tokenFiles) emit(join(distDir, file), withLayerOrder(readFileSync(join(tokensDist, file), 'utf8')))

  const index = await bundle(indexFile)
  const minified = await bundle(indexFile, { minify: true })
  emit(join(distDir, 'index.css'), index)
  emit(join(distDir, 'index.min.css'), minified)

  const gzip = (css) => gzipSync(css).length
  console.log(`Built ${outputs.length} files into ${rel(distDir)}/ (${lists.components.length} components, ${lists.skins.length} skins, ${tokenFiles.length} token files).`)
  console.log(`  index.css      ${kB(Buffer.byteLength(index))} (${kB(gzip(index))} gzip)`)
  console.log(`  index.min.css  ${kB(Buffer.byteLength(minified))} (${kB(gzip(minified))} gzip)`)
}

try {
  await main()
} catch (error) {
  console.error(`@ui/css: ${error.message}`)
  process.exitCode = 1
}
