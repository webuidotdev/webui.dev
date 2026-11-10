#!/usr/bin/env node
/**
 * Builds the registry served at /r:
 *   registry/items/<name>/meta.json + files  → dist/r/<name>.json   (patterns)
 *   packages/css/src/skins/<tag>.css          → dist/r/<tag>-skin.json
 *   built theme stylesheets                   → dist/r/<name>-theme.json
 *   starters/<template>/<flavor>/             → dist/r/<template>-<flavor>.json
 * plus dist/r/index.json (the catalog) and dist/r/schema/*.json.
 *
 * Items follow the shadcn registry item schema: our own type is kept in meta.type and mapped
 * to the closest shadcn type, element tags go to meta.elements, and registry dependencies
 * are published as absolute URLs so no client resolves them against another registry.
 *
 * Usage: node registry/scripts/build.mjs [--out <dir>] [--base-url <url>] [--check]
 */
import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const registryDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const repoRoot = resolve(registryDir, '..')

const { values: args } = parseArgs({
  options: {
    'out': { type: 'string' },
    'base-url': { type: 'string' },
    'check': { type: 'boolean' },
  },
})
const outDir = resolve(args.out ?? join(registryDir, 'dist', 'r'))
const baseUrl = (args['base-url'] ?? 'https://webui.dev/r').replace(/\/+$/, '')
const checkOnly = Boolean(args.check)

const ITEM_SCHEMA = 'https://ui.shadcn.com/schema/registry-item.json'
const REGISTRY_SCHEMA = 'https://ui.shadcn.com/schema/registry.json'
const PACKAGE = 'webui.dev'
/** The library version: skins, themes and starters version with it; patterns version on their own. */
const LIBRARY_VERSION = JSON.parse(await readFile(join(repoRoot, 'packages', 'ui', 'package.json'), 'utf8')).version
/** The range an item works with unless it says otherwise: the current release line. */
const DEFAULT_REQUIRES = `^${LIBRARY_VERSION}`
const publishedType = {
  'registry:pattern': 'registry:block',
  'registry:skin': 'registry:style',
  'registry:theme': 'registry:theme',
  'registry:template': 'registry:item',
}
const binaryExtensions = new Set(['.png', '.ico', '.jpg', '.jpeg', '.gif', '.webp', '.avif', '.woff', '.woff2'])
const skippedDirectories = new Set(['node_modules', 'dist', '.nuxt', '.output', '.data', '.cache', '.vite'])
const namedColors = /\b(?:black|white|red|green|blue|yellow|orange|purple|pink|gray|grey|silver|maroon|navy|teal|olive|lime|aqua|fuchsia|cyan|magenta|brown|gold|indigo|violet)\b/i
// relative colors derived from tokens (`oklch(from var(--x) l c h / 50%)`) are fine
const colorFunctions = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\((?!\s*from\s+(?:var\(|currentcolor))/i

const problems = []
const fail = (where, message) => problems.push(`${where}: ${message}`)

const schema = JSON.parse(await readFile(join(registryDir, 'schema', 'item.json'), 'utf8'))
const lightningcss = await import('lightningcss').catch(() => undefined)

const items = [
  ...await patternItems(),
  ...await skinItems(),
  ...await themeItems(),
  ...await starterItems(),
]

const names = new Set()
for (const item of items) {
  if (names.has(item.name)) fail(item.name, 'the name is used twice')
  names.add(item.name)
}
for (const item of items) {
  for (const dependency of item.registryDependencies ?? []) {
    const id = basename(dependency, '.json')
    if (!names.has(id)) fail(item.name, `depends on "${id}", which is not in the registry`)
  }
}

if (problems.length > 0) {
  console.error(`Registry build failed:\n${problems.map(problem => `  - ${problem}`).join('\n')}`)
  process.exit(1)
}

if (!checkOnly) {
  await rm(outDir, { recursive: true, force: true })
  await mkdir(join(outDir, 'schema'), { recursive: true })
  for (const item of items) {
    await writeJson(join(outDir, `${item.name}.json`), item)
    // Each version also under its own name, so `update` can compare with what a project installed.
    await writeJson(join(outDir, `${item.name}@${item.meta.version}.json`), item)
  }
  await writeJson(join(outDir, 'index.json'), {
    $schema: REGISTRY_SCHEMA,
    name: 'ui',
    homepage: 'https://webui.dev',
    items: items.map(({ $schema, docs, files, ...item }) => ({
      ...item,
      files: files.map(({ content, encoding, ...file }) => file),
    })),
  })
  for (const file of await readdir(join(registryDir, 'schema'))) {
    await writeFile(join(outDir, 'schema', file), await readFile(join(registryDir, 'schema', file)))
  }
}

const count = type => items.filter(item => item.meta.type === type).length
console.log(`${checkOnly ? 'Checked' : `Built ${relative(process.cwd(), outDir) || '.'}:`} ${items.length} items (${count('registry:pattern')} patterns, ${count('registry:skin')} skins, ${count('registry:theme')} themes, ${count('registry:template')} starters)`)

// ── patterns ────────────────────────────────────────────────────────────────

async function patternItems() {
  const itemsDir = join(registryDir, 'items')
  const built = []
  for (const entry of await readdir(itemsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const dir = join(itemsDir, entry.name)
    const where = `items/${entry.name}`
    let meta
    try {
      meta = JSON.parse(await readFile(join(dir, 'meta.json'), 'utf8'))
    } catch (error) {
      fail(where, `meta.json is missing or invalid (${error.message})`)
      continue
    }
    for (const message of validate(schema, meta)) fail(`${where}/meta.json`, message)
    if (meta.name !== entry.name) fail(where, `meta.json names "${meta.name}", but the folder is "${entry.name}"`)
    if (meta.type === 'registry:template') fail(where, 'starters live in starters/, not in registry/items/')

    const listed = new Set((meta.files ?? []).map(file => file.path))
    for (const file of await readdir(dir)) {
      if (file !== 'meta.json' && !listed.has(file)) fail(where, `${file} is not listed in meta.json`)
    }

    const files = []
    for (const file of meta.files ?? []) {
      const path = join(dir, file.path)
      if (!existsSync(path)) {
        fail(where, `${file.path} does not exist`)
        continue
      }
      const content = await readFile(path, 'utf8')
      if (file.path.endsWith('.css')) checkCss(`${where}/${file.path}`, content)
      if (/\.(html|js)$/.test(file.path)) checkMarkup(`${where}/${file.path}`, content)
      files.push({ path: `items/${meta.name}/${file.path}`, type: 'registry:file', target: file.target, content })
    }

    const elements = meta.dependencies ?? []
    built.push(publish({
      name: meta.name,
      type: meta.type,
      version: meta.version,
      requires: meta.requires,
      title: meta.title,
      description: meta.description,
      elements,
      registryDependencies: meta.registryDependencies,
      files,
      categories: meta.categories,
      docs: meta.docs,
      meta: meta.meta,
    }))
  }
  return built.toSorted((a, b) => a.name.localeCompare(b.name))
}

// ── skins (the look of each element, from the CSS package) ─────────────────

async function skinItems() {
  const dir = join(repoRoot, 'packages', 'css', 'src', 'skins')
  if (!existsSync(dir)) return []
  const built = []
  for (const file of (await readdir(dir)).filter(name => name.endsWith('.css') && !name.startsWith('_')).toSorted()) {
    const tag = basename(file, '.css')
    const content = await readFile(join(dir, file), 'utf8')
    checkCss(`packages/css/src/skins/${file}`, content, { strict: false })
    built.push(publish({
      name: `${tag}-skin`,
      type: 'registry:skin',
      title: `${tag} skin`,
      description: leadingComment(content) ?? `The default look of <${tag}>, built from tokens in @layer ui.skins.`,
      elements: [tag],
      files: [{ path: `skins/${file}`, type: 'registry:file', target: file, content }],
      categories: ['skins'],
    }))
  }
  return built
}

// ── themes (token overrides, from the built CSS) ────────────────────────────

async function themeItems() {
  const candidates = [
    join(repoRoot, 'packages', 'css', 'dist', 'themes'),
    join(repoRoot, 'packages', 'tokens', 'dist', 'themes'),
  ]
  const seen = new Map()
  for (const dir of candidates) {
    if (!existsSync(dir)) continue
    for (const file of (await readdir(dir)).filter(name => name.endsWith('.css') && !name.startsWith('_')).toSorted()) {
      if (!seen.has(file)) seen.set(file, join(dir, file))
    }
  }
  const descriptions = {
    default: 'Calm neutral surfaces with one expressive accent: the look every skin is designed against.',
    flat: 'No elevation in the page: surfaces separate by a 1px border and their tone, and only floating layers keep a faint shadow.',
    depth: 'Convex controls and cards and concave fields and tracks, from paired 1px insets and a sheen of one hue.',
    mono: 'Pure neutrals, so color appears only in the accent and the status fills; crisper borders and tighter radii.',
  }
  const built = []
  for (const [file, path] of seen) {
    const name = basename(file, '.css')
    const content = await readFile(path, 'utf8')
    built.push(publish({
      name: `${name}-theme`,
      type: 'registry:theme',
      title: `${name[0].toUpperCase()}${name.slice(1)} theme`,
      description: descriptions[name] ?? `The ${name} theme: overrides of the system tokens, accent inputs and materials.`,
      elements: [],
      files: [{ path: `themes/${file}`, type: 'registry:file', target: file, content }],
      categories: ['themes'],
    }))
  }
  return built
}

// ── starters (templates × flavors) ──────────────────────────────────────────

async function starterItems() {
  const startersDir = join(repoRoot, 'starters')
  if (!existsSync(startersDir)) return []
  const templates = { blank: 'Blank', site: 'Site', app: 'App' }
  const flavors = { html: 'HTML', vite: 'Vite', nuxt: 'Nuxt' }
  const descriptions = {
    blank: 'The HTML boilerplate with the design system CSS: capo-ordered head, no-flash color scheme, icons, manifest and security headers.',
    site: 'A content site on the boilerplate: landmarks, skip link, search, prose, cross-document view transitions and speculation rules.',
    app: 'An installable app shell on the boilerplate: header with search, sidebar that becomes a drawer, tab bar on phones, safe areas.',
  }
  const built = []
  for (const template of Object.keys(templates)) {
    for (const flavor of Object.keys(flavors)) {
      const dir = join(startersDir, template, flavor)
      if (!existsSync(dir)) continue
      const files = []
      for (const file of await listFiles(dir)) {
        const buffer = await readFile(join(dir, file))
        const binary = binaryExtensions.has(extname(file).toLowerCase())
        files.push({
          path: `starters/${template}/${flavor}/${file}`,
          type: 'registry:file',
          target: file,
          content: binary ? buffer.toString('base64') : buffer.toString('utf8'),
          ...(binary ? { encoding: 'base64' } : {}),
        })
      }
      if (!files.some(file => file.target === 'README.md')) fail(`starters/${template}/${flavor}`, 'README.md is missing')
      built.push(publish({
        name: `${template}-${flavor}`,
        type: 'registry:template',
        title: `${templates[template]} starter (${flavors[flavor]})`,
        description: descriptions[template],
        elements: [],
        files,
        categories: ['starters'],
        meta: { template, flavor },
      }))
    }
  }
  return built
}

// ── helpers ─────────────────────────────────────────────────────────────────

function publish({ name, type, version = LIBRARY_VERSION, requires = DEFAULT_REQUIRES, title, description, elements, registryDependencies = [], files, categories, docs, meta = {} }) {
  const needsPackage = elements.length > 0 || type === 'registry:skin'
  return {
    $schema: ITEM_SCHEMA,
    name,
    type: publishedType[type],
    title,
    description,
    ...(needsPackage ? { dependencies: [PACKAGE] } : {}),
    ...(registryDependencies.length > 0 ? { registryDependencies: registryDependencies.map(id => `${baseUrl}/${id}.json`) } : {}),
    files,
    ...(categories?.length ? { categories } : {}),
    ...(docs ? { docs } : {}),
    meta: { ...meta, type, version, requires, elements },
  }
}

async function listFiles(root, dir = root) {
  const found = []
  for (const entry of (await readdir(dir, { withFileTypes: true })).toSorted((a, b) => a.name.localeCompare(b.name))) {
    if (entry.name === '.DS_Store') continue
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (!skippedDirectories.has(entry.name)) found.push(...await listFiles(root, full))
    } else if (entry.isFile()) {
      found.push(relative(root, full).split(sep).join('/'))
    }
  }
  return found
}

function leadingComment(css) {
  const match = /^\s*\/\*+\s*([\s\S]*?)\s*\*\//.exec(css)
  const text = match?.[1].split('\n').map(line => line.replace(/^\s*\*\s?/, '').trim()).filter(Boolean).join(' ')
  return text || undefined
}

/**
 * Skins and recipes use tokens only: no raw colors besides transparent, currentColor and system colors.
 * Recipes fail the build; skins belong to the CSS package, so there it is a warning.
 */
function checkCss(where, css, { strict = true } = {}) {
  const report = strict ? fail : (place, message) => console.warn(`warning: ${place}: ${message}`)
  const code = css.replace(/\/\*[\s\S]*?\*\//g, '')
  for (const match of code.matchAll(/(?:^|[;{])\s*(--[\w-]+|[a-z-]+)\s*:\s*([^;{}]+)(?=[;}])/g)) {
    const [, property, value] = match
    if (property.startsWith('--')) continue
    if (/#[0-9a-f]{3,8}\b/i.test(value) || colorFunctions.test(value) || namedColors.test(value.replace(/var\([^)]*\)/g, ''))) {
      report(where, `raw color in "${property}: ${value.trim()}" (use a token)`)
    }
  }
  if (lightningcss) {
    try {
      lightningcss.transform({ filename: where, code: Buffer.from(css), errorRecovery: false })
    } catch (error) {
      fail(where, `CSS does not parse: ${error.message}${error.loc ? ` (line ${error.loc.line})` : ''}`)
    }
  }
}

/** Recipes never build markup from strings. */
function checkMarkup(where, text) {
  if (/\.(?:innerHTML|outerHTML)\s*=|insertAdjacentHTML|document\.write/.test(text)) {
    fail(where, 'builds markup from strings; use document.createElement and textContent')
  }
  if (/\bon[a-z]+\s*=\s*["']/i.test(text) && where.endsWith('.html')) {
    fail(where, 'uses an inline event handler attribute, which a strict CSP blocks')
  }
}

/** A validator for the JSON Schema keywords item.json uses. */
function validate(node, value, path = '') {
  const errors = []
  const at = path || '(root)'
  if (node.enum && !node.enum.includes(value)) errors.push(`${at} must be one of ${node.enum.join(', ')}`)
  if (node.type) {
    const type = Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value
    if (type !== node.type) {
      errors.push(`${at} must be ${node.type === 'array' ? 'an array' : `a ${node.type}`}`)
      return errors
    }
  }
  if (typeof value === 'string') {
    if (node.minLength !== undefined && value.length < node.minLength) errors.push(`${at} must not be empty`)
    if (node.pattern && !new RegExp(node.pattern, 'u').test(value)) errors.push(`${at} "${value}" does not match ${node.pattern}`)
  }
  if (Array.isArray(value)) {
    if (node.minItems !== undefined && value.length < node.minItems) errors.push(`${at} needs at least ${node.minItems} entries`)
    if (node.uniqueItems && new Set(value.map(entry => JSON.stringify(entry))).size !== value.length) errors.push(`${at} has duplicates`)
    if (node.items) value.forEach((entry, index) => errors.push(...validate(node.items, entry, `${path}[${index}]`)))
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const key of node.required ?? []) {
      if (!(key in value)) errors.push(`${path ? `${path}.` : ''}${key} is required`)
    }
    for (const [key, entry] of Object.entries(value)) {
      const child = node.properties?.[key]
      if (child) errors.push(...validate(child, entry, path ? `${path}.${key}` : key))
      else if (node.additionalProperties === false) errors.push(`${path ? `${path}.` : ''}${key} is not allowed`)
    }
  }
  return errors
}

async function writeJson(file, data) {
  await writeFile(file, `${JSON.stringify(data, null, 2)}\n`)
}
