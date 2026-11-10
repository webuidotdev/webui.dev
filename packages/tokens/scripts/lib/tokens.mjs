// Loads DTCG 2025.10 token files, flattens them into CSS custom property names
// and merges theme overrides. Extensions for CSS output live under $extensions.ui.

import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

export const TYPES = new Set([
  'color', 'dimension', 'fontFamily', 'fontWeight', 'duration', 'cubicBezier', 'number',
  'strokeStyle', 'border', 'transition', 'shadow', 'gradient', 'typography',
])

// Conditions a token can vary under, in cascade order: later blocks win.
export const VARIANTS = {
  'pointer-coarse': '@media (pointer: coarse)',
  // Wide-gamut displays: a Rec2020 display matches both queries, so its block comes later and wins.
  'gamut-p3': '@media (color-gamut: p3)',
  'gamut-rec2020': '@media (color-gamut: rec2020)',
  'contrast-color': '@supports (color: contrast-color(red))',
  'reduced-motion': '@media (prefers-reduced-motion: reduce)',
  'contrast-more': '@media (prefers-contrast: more)',
  'reduced-transparency': '@media (prefers-reduced-transparency: reduce)',
  'forced-colors': '@media (forced-colors: active)',
}

export const THEMES = ['default', 'flat', 'depth', 'mono']

export async function readJson(file) {
  return JSON.parse(await readFile(file, 'utf8'))
}

export async function loadSources(srcDir) {
  const [reference, system, motion] = await Promise.all(
    ['reference', 'system', 'motion'].map((tier) => readJson(join(srcDir, `${tier}.tokens.json`))),
  )
  const themes = Object.fromEntries(
    await Promise.all(THEMES.map(async (name) => [name, await readJson(join(srcDir, 'themes', `${name}.tokens.json`))])),
  )
  return { reference, system, motion, themes }
}

export const cssName = (path) => `--${path.filter((part) => part !== '$root').join('-')}`

// Walks a DTCG tree and returns Map<cssName, token>, inheriting $type from groups.
// Theme files may hold partial tokens: no $value, only variant entries under
// $extensions.ui.when. They are only valid as overrides of an existing token.
export function flatten(tree, tier, { partial = false } = {}) {
  const tokens = new Map()
  const walk = (node, path, inheritedType) => {
    const type = node.$type ?? inheritedType
    for (const [key, child] of Object.entries(node)) {
      if (key.startsWith('$') && key !== '$root') continue
      if (!child || typeof child !== 'object' || Array.isArray(child)) continue
      if (/[{}.]/.test(key)) throw new Error(`Invalid token name "${key}" at ${path.join('.')}`)
      const childPath = [...path, key]
      const isPartial = partial && !('$value' in child) && child.$extensions?.ui?.when && !hasChildren(child)
      if ('$value' in child || isPartial) {
        const token = makeToken(child, childPath, child.$type ?? type, tier, isPartial)
        if (tokens.has(token.name)) throw new Error(`Duplicate token ${token.name}`)
        tokens.set(token.name, token)
      } else {
        walk(child, childPath, type)
      }
    }
  }
  walk(tree, [], tree.$type)
  return tokens
}

const hasChildren = (node) => Object.keys(node).some((key) => !key.startsWith('$'))

function makeToken(node, path, type, tier, partial) {
  if (!type && !partial) throw new Error(`Token ${path.join('.')} has no $type`)
  if (type && !TYPES.has(type)) throw new Error(`Token ${path.join('.')} has unknown $type "${type}"`)
  const ui = node.$extensions?.ui ?? {}
  for (const variant of Object.keys(ui.when ?? {})) {
    if (!(variant in VARIANTS)) throw new Error(`Token ${path.join('.')} has unknown variant "${variant}"`)
  }
  return {
    name: cssName(path),
    path: path.join('.'),
    tier,
    type,
    description: node.$description,
    value: node.$value,
    dark: ui.dark,
    css: ui.css,
    fluid: ui.fluid,
    unit: ui.unit,
    mix: ui.mix,
    spring: ui.spring,
    emit: ui.emit !== false,
    when: ui.when ?? {},
  }
}

// Theme override: a token that sets $value or css replaces the whole value spec;
// variant entries merge per variant, so unspecified variants keep the base entry.
export function mergeToken(base, override) {
  if (!base) {
    if (override.value === undefined) throw new Error(`Partial override ${override.name} has no base token`)
    return override
  }
  const redefines = override.value !== undefined || override.css !== undefined
  return {
    ...base,
    type: override.type ?? base.type,
    description: override.description ?? base.description,
    ...(redefines && {
      value: override.value,
      dark: override.dark,
      css: override.css,
      fluid: override.fluid,
      mix: override.mix,
      unit: override.unit ?? base.unit,
    }),
    when: { ...base.when, ...override.when },
  }
}

const UNITS = { dimension: ['px', 'rem'], duration: ['ms', 's'] }
const isReference = (value) => typeof value === 'string' && /^\{[^}]+\}$/.test(value)

// Structural checks against the DTCG 2025.10 value shapes this package uses.
export function validate(token) {
  const { type, value, name } = token
  if (value === undefined || isReference(value)) return
  const fail = (message) => { throw new Error(`${name}: ${message}`) }
  const color = (c) => {
    if (isReference(c)) return
    if (!c || c.colorSpace !== 'oklch' || !Array.isArray(c.components) || c.components.length !== 3) fail('color must be an oklch DTCG color object')
    if (c.alpha !== undefined && (c.alpha < 0 || c.alpha > 1)) fail('alpha must be within 0–1')
  }
  const dimension = (d, kind = 'dimension') => {
    if (isReference(d)) return
    if (typeof d?.value !== 'number' || !UNITS[kind].includes(d.unit)) fail(`${kind} needs { value, unit: ${UNITS[kind].join('|')} }`)
  }
  switch (type) {
    case 'color': return color(value)
    case 'dimension': return dimension(value)
    case 'duration': return dimension(value, 'duration')
    case 'number': if (typeof value !== 'number') fail('number must be a JSON number'); return
    case 'fontWeight': if (typeof value !== 'number' || value < 1 || value > 1000) fail('fontWeight must be 1–1000'); return
    case 'fontFamily': if (typeof value !== 'string' && !Array.isArray(value)) fail('fontFamily must be a string or array'); return
    case 'cubicBezier':
      if (!Array.isArray(value) || value.length !== 4 || value[0] < 0 || value[0] > 1 || value[2] < 0 || value[2] > 1) fail('cubicBezier needs [x1, y1, x2, y2] with x in 0–1')
      return
    case 'shadow':
      for (const layer of Array.isArray(value) ? value : [value]) {
        color(layer.color)
        for (const key of ['offsetX', 'offsetY', 'blur', 'spread']) dimension(layer[key])
      }
      return
    case 'gradient':
      if (!Array.isArray(value) || value.length < 2) fail('gradient needs two or more stops')
      for (const stop of value) {
        color(stop.color)
        if (typeof stop.position !== 'number' || stop.position < 0 || stop.position > 1) fail('gradient stop position must be within 0–1')
      }
      return
    case 'typography':
      for (const key of ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight']) if (value[key] === undefined) fail(`typography needs ${key}`)
      return
    default: fail(`unsupported type ${type}`)
  }
}

export function mergeMaps(base, override) {
  const merged = new Map(base)
  for (const [name, token] of override) merged.set(name, mergeToken(base.get(name), token))
  return merged
}

// Resolves "{a.b}" references to CSS names; throws on unknown references.
export function referenceIndex(tokens) {
  const byPath = new Map()
  for (const token of tokens.values()) {
    byPath.set(token.path, token)
    if (token.path.endsWith('.$root')) byPath.set(token.path.slice(0, -'.$root'.length), token)
  }
  return (path, from) => {
    const token = byPath.get(path)
    if (!token) throw new Error(`Unknown reference {${path}} in ${from}`)
    return token
  }
}
