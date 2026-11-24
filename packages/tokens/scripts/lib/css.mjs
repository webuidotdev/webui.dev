// Converts DTCG values (plus $extensions.ui) into CSS custom property values
// and assembles the layered stylesheets.

import { VARIANTS } from './tokens.mjs'

// Fluid values interpolate between these viewport widths (px).
export const FLUID_VIEWPORT = [360, 1280]

const GENERIC_FAMILIES = new Set([
  'serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-serif', 'ui-sans-serif',
  'ui-monospace', 'ui-rounded', 'emoji', 'math', 'fangsong', '-apple-system', 'BlinkMacSystemFont',
])

export function num(value, digits = 4) {
  const rounded = Number(value.toFixed(digits))
  return Object.is(rounded, -0) ? '0' : String(rounded)
}

export function colorToCss(color) {
  if (typeof color === 'string') return color
  const { colorSpace, components, alpha = 1 } = color
  if (colorSpace !== 'oklch') throw new Error(`Unsupported color space ${colorSpace}`)
  const [l, c, h] = components.map((part, i) => (part === 'none' ? 'none' : num(part, i === 2 ? 2 : 4)))
  return alpha < 1 ? `oklch(${l} ${c} ${h} / ${num(alpha, 3)})` : `oklch(${l} ${c} ${h})`
}

const dimension = ({ value, unit }) => `${num(value)}${unit}`

const family = (name) => (GENERIC_FAMILIES.has(name) || /^[A-Za-z][A-Za-z0-9-]*$/.test(name) ? name : JSON.stringify(name))

function shadowLayer(layer, color, ref) {
  const parts = [layer.offsetX, layer.offsetY, layer.blur, layer.spread].map((part) => (typeof part === 'string' ? ref(part) : dimension(part)))
  return `${layer.inset ? 'inset ' : ''}${parts.join(' ')} ${color}`
}

const sameGeometry = (a, b) => ['offsetX', 'offsetY', 'blur', 'spread', 'inset'].every((key) => JSON.stringify(a[key]) === JSON.stringify(b[key]))

// Converts one value (not a light/dark pair) of the token's type.
function single(type, value, ref, unit) {
  if (typeof value === 'string' && /^\{[^}]+\}$/.test(value)) return ref(value)
  switch (type) {
    case 'color': return colorToCss(value)
    case 'dimension':
    case 'duration': return dimension(value)
    case 'number': return `${num(value)}${unit ?? ''}`
    case 'cubicBezier': return `cubic-bezier(${value.map((part) => num(part, 3)).join(', ')})`
    case 'fontFamily': return (Array.isArray(value) ? value : [value]).map(family).join(', ')
    case 'fontWeight': return String(value)
    // DTCG gradients carry no direction; tokens of this package are vertical (top to bottom).
    case 'gradient': return `linear-gradient(${value.map((stop) => `${colorOf(stop.color, ref)} ${num(stop.position * 100)}%`).join(', ')})`
    default: throw new Error(`Cannot convert ${type} to CSS`)
  }
}

function colorOf(color, ref) {
  return typeof color === 'string' && /^\{[^}]+\}$/.test(color) ? ref(color) : colorToCss(color)
}

// mix: { by: '{number.token}', percent: [..] } scales each layer's color opacity,
// e.g. elevation shadows derived from --shadow-color and --shadow-strength.
function shadow({ value, dark, mix }, ref) {
  const light = Array.isArray(value) ? value : [value]
  if (mix) {
    return light.map((layer, i) => {
      const color = `color-mix(in oklab, ${colorOf(layer.color, ref)} calc(${ref(mix.by)} * ${num(mix.percent[i])}%), transparent)`
      return shadowLayer(layer, color, ref)
    }).join(', ')
  }
  if (dark === undefined) return light.map((layer) => shadowLayer(layer, colorOf(layer.color, ref), ref)).join(', ')
  const night = Array.isArray(dark) ? dark : [dark]
  const layers = []
  for (let i = 0; i < Math.max(light.length, night.length); i++) {
    const [day, eve] = [light[i], night[i]]
    if (day && eve && sameGeometry(day, eve)) {
      layers.push(shadowLayer(day, pair(colorOf(day.color, ref), colorOf(eve.color, ref)), ref))
      continue
    }
    if (day) layers.push(shadowLayer(day, `light-dark(${colorOf(day.color, ref)}, transparent)`, ref))
    if (eve) layers.push(shadowLayer(eve, `light-dark(transparent, ${colorOf(eve.color, ref)})`, ref))
  }
  return layers.join(', ')
}

const pair = (light, dark) => (light === dark ? light : `light-dark(${light}, ${dark})`)

function fluid(max, min) {
  const [from, to] = FLUID_VIEWPORT
  const [lo, hi] = [min, max].map(({ value, unit }) => (unit === 'rem' ? value * 16 : value))
  const slope = (hi - lo) / (to - from)
  const intercept = lo - slope * from
  return `clamp(${dimension(min)}, ${num(intercept / 16)}rem + ${num(slope * 100)}vw, ${dimension(max)})`
}

// spec: { value, dark, css, fluid, unit } — the token itself or a variant entry.
export function specToCss(type, spec, ref) {
  if (spec.css !== undefined) return spec.css.replace(/\{[^}]+\}/g, (match) => ref(match))
  if (spec.fluid) return fluid(spec.value, spec.fluid.min)
  if (type === 'shadow') return shadow(spec, ref)
  const light = single(type, spec.value, ref, spec.unit)
  return spec.dark === undefined ? light : pair(light, single(type, spec.dark, ref, spec.unit))
}

// Returns { normal, variants: { name: css } } for a token.
export function tokenToCss(token, ref) {
  const own = (path) => ref(path, token.name)
  const normal = specToCss(token.type, token, own)
  const variants = {}
  for (const [variant, entry] of Object.entries(token.when)) {
    if (entry === null) continue
    variants[variant] = specToCss(token.type, { unit: token.unit, ...entry }, own)
  }
  return { normal, variants }
}

// --- stylesheet assembly --------------------------------------------------

export const ROOT = ':root'
export const DERIVED = ':root, :where([data-theme])'
export const themeSelector = (name) => `:is(:root:not([data-theme]), [data-theme="${name}"])`

function block(selector, declarations, indent) {
  if (declarations.length === 0) return ''
  const pad = '  '.repeat(indent)
  const lines = declarations.map(([name, value]) => `${pad}  ${name}: ${value};`)
  return `${pad}${selector} {\n${lines.join('\n')}\n${pad}}\n`
}

// entries: [{ name, css: { normal, variants }, derived, comment? }]
// selectorFor(entry) picks the selector; variants come after, in VARIANTS order.
export function layerCss(entries, selectorFor, header) {
  let body = ''
  const groups = new Map()
  for (const entry of entries) {
    const selector = selectorFor(entry)
    if (!groups.has(selector)) groups.set(selector, [])
    groups.get(selector).push([entry.name, entry.css.normal])
  }
  for (const [selector, declarations] of groups) body += block(selector, declarations, 1)

  for (const [variant, condition] of Object.entries(VARIANTS)) {
    const bySelector = new Map()
    for (const entry of entries) {
      const value = entry.css.variants[variant]
      if (value === undefined) continue
      const selector = selectorFor(entry)
      if (!bySelector.has(selector)) bySelector.set(selector, [])
      bySelector.get(selector).push([entry.name, value])
    }
    if (bySelector.size === 0) continue
    body += `\n  ${condition} {\n`
    for (const [selector, declarations] of bySelector) body += block(selector, declarations, 2)
    body += '  }\n'
  }
  return `${header}@layer ui.tokens {\n${body}}\n`
}
