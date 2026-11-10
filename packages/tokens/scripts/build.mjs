#!/usr/bin/env node
// Builds the design tokens from the DTCG sources in src/:
//   dist/tokens.css            every token in @layer ui.tokens, with media variants
//   dist/themes/<theme>.css    default, flat, depth, mono (standalone or via [data-theme])
//   dist/tokens.json           flat { "--name": "css value" } of tokens.css
//   dist/tokens.meta.json      tiers, types, descriptions, variants, theme values and
//                              resolved colors per theme and scheme (for the docs site)
// Generated sections of the sources (ramp steps, spring curves) are regenerated
// first. Pass --check to fail instead of rewriting them when they are stale.

import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { converter, formatHex } from 'culori'
import { formatJson } from './lib/json.mjs'
import { flatten, loadSources, mergeMaps, referenceIndex, THEMES, validate, VARIANTS } from './lib/tokens.mjs'
import { generateRamps } from './lib/ramps.mjs'
import { cssSpring } from './lib/spring.mjs'
import { DERIVED, layerCss, num, ROOT, themeSelector, tokenToCss } from './lib/css.mjs'
import { computeEnv, parseStylesheet, resolveColor } from './lib/evaluate.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = join(root, 'src')
const dist = join(root, 'dist')
const check = process.argv.includes('--check')
const toOklch = converter('oklch')

const HEADER = `/* Design tokens. Generated from src/*.tokens.json (DTCG 2025.10) by scripts/build.mjs; do not edit. */\n`
const TIER_ORDER = ['theme', 'reference', 'system', 'motion']

// --- 1. regenerate generated source sections ----------------------------------

const sources = await loadSources(src)
// Theme inputs (hue and chroma of gray and accent), default first; other themes
// fall back to the default for inputs they do not set.
const themeInputs = THEMES.map((name) => Object.fromEntries(
  [...flatten(sources.themes[name], 'theme', { partial: true }).values()].map((token) => [token.path, token.value]),
))
const inputs = themeInputs.map((own) => ({ ...themeInputs[0], ...own }))

const recipe = sources.reference.$extensions.ui.ramps
const ramps = generateRamps(recipe, inputs)
const { $description, $extensions, ...rest } = sources.reference
const reference = { $description, $extensions, ...ramps }
for (const [key, group] of Object.entries(rest)) if (!(key in ramps)) reference[key] = group

const motion = structuredClone(sources.motion)
const visit = (node) => {
  for (const child of Object.values(node)) {
    if (!child || typeof child !== 'object' || Array.isArray(child)) continue
    const params = child.$root?.$extensions?.ui?.spring
    if (params) {
      const { duration, easing, bezier } = cssSpring(params)
      child.$root.$value = bezier
      child.$root.$extensions.ui.css = easing
      child.duration.$value = { value: duration, unit: 'ms' }
    }
    if (!('$value' in child)) visit(child)
  }
}
visit(motion)

const stale = []
for (const [file, content] of [['reference.tokens.json', reference], ['motion.tokens.json', motion]]) {
  const path = join(src, file)
  const next = formatJson(content)
  if (next !== await readFile(path, 'utf8')) {
    if (check) stale.push(file)
    else await writeFile(path, next)
  }
}
if (stale.length) {
  console.error(`Generated sections are stale in ${stale.join(', ')}. Run: node packages/tokens/scripts/build.mjs`)
  process.exit(1)
}

// --- 2. flatten and merge ----------------------------------------------------

let base = new Map()
for (const [tier, tree] of [['reference', reference], ['system', sources.system], ['motion', motion]]) {
  for (const [name, token] of flatten(tree, tier)) {
    if (base.has(name)) throw new Error(`${name} is defined twice`)
    base.set(name, token)
  }
}
const themeMaps = Object.fromEntries(THEMES.map((name) => [name, flatten(sources.themes[name], 'theme', { partial: true })]))
base = mergeMaps(base, themeMaps.default)
base = new Map([...base].toSorted(([, a], [, b]) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier)))

const themed = Object.fromEntries(THEMES.map((name) => [name, mergeMaps(base, themeMaps[name])]))
for (const [name, map] of Object.entries(themed)) {
  for (const token of map.values()) {
    if (!base.has(token.name)) throw new Error(`Theme ${name} defines ${token.name}, which is not a base token`)
    validate(token)
  }
}

// Every token any theme sets: each theme file declares all of them, so themes can
// nest ([data-theme] inside [data-theme]) without inheriting each other's values.
const themedNames = new Set(THEMES.flatMap((name) => [...themeMaps[name].keys()]))

// A token is re-declared on every [data-theme] element (DERIVED) only when its value depends,
// through var(), on a token that a theme sets: custom properties resolve where they are
// declared, so a ramp computed on :root would ignore a nested theme's inputs. Tokens built only
// from static ones (--flow-space, the touch control heights) stay on :root, so an author's
// override on an ancestor keeps inheriting through a nested theme.
function toCss(tokens) {
  const lookup = referenceIndex(tokens)
  const ref = (match, from) => `var(${lookup(match.slice(1, -1), from).name})`
  const result = new Map()
  for (const [name, token] of tokens) {
    if (!token.emit) continue
    const css = tokenToCss(token, ref)
    const values = [css.normal, ...Object.values(css.variants)]
    const refs = new Set(values.flatMap((value) => [...value.matchAll(/var\((--[\w-]+)/g)].map(([, used]) => used)))
    result.set(name, { name, token, css, refs })
  }
  const dependent = new Map()
  const dependsOnTheme = (name) => {
    if (!dependent.has(name)) {
      dependent.set(name, false)
      dependent.set(name, [...(result.get(name)?.refs ?? [])].some((used) => themedNames.has(used) || dependsOnTheme(used)))
    }
    return dependent.get(name)
  }
  for (const entry of result.values()) entry.derived = dependsOnTheme(entry.name)
  return result
}

const baseCss = toCss(base)
const themeCss = Object.fromEntries(THEMES.map((name) => [name, toCss(themed[name])]))

// --- 3. stylesheets ------------------------------------------------------------

const tokensCss = layerCss([...baseCss.values()], (entry) => (entry.derived ? DERIVED : ROOT), HEADER)
const themeFiles = Object.fromEntries(THEMES.map((name) => {
  const entries = [...themeCss[name].values()].filter((entry) => themedNames.has(entry.name))
  const header = `/* Theme "${name}". Standalone: import it after tokens.css. Switchable: import every theme and set data-theme="${name}" on <html> or any element. Generated by scripts/build.mjs; do not edit. */\n`
  return [name, layerCss(entries, () => themeSelector(name), header)]
}))

// --- 4. JSON exports -----------------------------------------------------------

const flat = Object.fromEntries([...baseCss.values()].map(({ name, css }) => [name, css.normal]))

const rules = [parseStylesheet(tokensCss), ...THEMES.map((name) => parseStylesheet(themeFiles[name]))]
const oklchText = (color) => {
  const alpha = color.alpha ?? 1
  const chroma = color.c ?? 0
  const hue = chroma < 0.0005 ? 0 : color.h ?? 0
  return `oklch(${num(color.l, 4)} ${num(chroma, 4)} ${num(hue, 2)}${alpha < 1 ? ` / ${num(alpha, 3)}` : ''})`
}
// Wide-gamut displays: a Rec2020 display matches both gamut queries.
const WIDE = { p3: ['gamut-p3'], rec2020: ['gamut-p3', 'gamut-rec2020'] }
const resolved = (theme, name) => {
  const env = computeEnv(rules, { theme })
  const wide = Object.entries(WIDE).map(([gamut, variants]) => [gamut, computeEnv(rules, { theme, variants: new Set(variants) })])
  const out = {}
  for (const scheme of ['light', 'dark']) {
    const color = toOklch(resolveColor(env, name, scheme))
    const alpha = color.alpha ?? 1
    const base = oklchText(color)
    out[scheme] = {
      oklch: base,
      hex: formatHex(color),
      ...(alpha < 1 && { alpha: Number(alpha.toFixed(3)) }),
      // What a P3 or Rec2020 display shows, where it differs from the sRGB value.
      ...Object.fromEntries(wide.map(([gamut, wideEnv]) => [gamut, oklchText(toOklch(resolveColor(wideEnv, name, scheme)))]).filter(([, value]) => value !== base)),
    }
  }
  return out
}

const meta = {
  $description: 'Token catalog for documentation: tier, type, description, CSS value, variant values, theme overrides and resolved colors per theme and color scheme.',
  themes: Object.fromEntries(THEMES.map((name) => [name, sources.themes[name].$description ?? ''])),
  variants: VARIANTS,
  tokens: [...base.values()].map((token) => {
    const entry = baseCss.get(token.name)
    const themes = {}
    for (const name of THEMES) {
      const own = themeCss[name].get(token.name)
      if (own && themedNames.has(token.name) && own.css.normal !== entry?.css.normal) themes[name] = own.css.normal
    }
    return {
      name: token.name,
      path: token.path,
      tier: token.tier,
      type: token.type,
      ...(token.description && { description: token.description }),
      value: token.value,
      ...(!token.emit && { documentationOnly: true }),
      ...(entry && { css: entry.css.normal }),
      ...(entry && Object.keys(entry.css.variants).length && { variants: entry.css.variants }),
      ...(Object.keys(themes).length && { themes }),
      ...(token.type === 'color' && entry && { resolved: Object.fromEntries(THEMES.map((name) => [name, resolved(name, token.name)])) }),
    }
  }),
}

// --- 5. write --------------------------------------------------------------------

// A theme that was removed must not linger in dist/ (the CSS build and the registry copy every file).
await rm(join(dist, 'themes'), { recursive: true, force: true })
await mkdir(join(dist, 'themes'), { recursive: true })
const outputs = [
  ['tokens.css', tokensCss],
  ...THEMES.map((name) => [`themes/${name}.css`, themeFiles[name]]),
  ['tokens.json', formatJson(flat)],
  ['tokens.meta.json', formatJson(meta)],
]
for (const [file, content] of outputs) await writeFile(join(dist, file), content)

const size = (content) => `${(Buffer.byteLength(content) / 1024).toFixed(1)} kB (${(gzipSync(content).length / 1024).toFixed(1)} kB gzip)`
console.log(`Built ${baseCss.size} tokens (${[...base.values()].filter((t) => !t.emit).length} documentation-only), ${themedNames.size} themed per theme:`)
for (const [file, content] of outputs) console.log(`  ${relative(process.cwd(), join(dist, file))}  ${size(content)}`)
