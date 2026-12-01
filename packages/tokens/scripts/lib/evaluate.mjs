// Reads the generated stylesheets back and resolves token values the way a
// browser does for the selectors and functions this package emits: the cascade
// for <html>, var() substitution, light-dark(), calc(), oklch(), color-mix() and
// contrast-color(). Used by contrast.mjs and for the resolved values in tokens.meta.json.

import { converter, parse as parseColor, wcagContrast } from 'culori'

const toRgb = converter('rgb')
const toOklab = converter('oklab')

// --- stylesheet parsing ----------------------------------------------------

// Returns [{ conditions: string[], selector, declarations: [[name, value]] }] in source order.
export function parseStylesheet(text) {
  const rules = []
  const source = text.replace(/\/\*[\s\S]*?\*\//g, '')
  let i = 0
  const stack = []
  let buffer = ''
  while (i < source.length) {
    const char = source[i]
    if (char === '{') {
      const prelude = buffer.trim()
      buffer = ''
      if (prelude.startsWith('@')) {
        stack.push({ kind: 'at', prelude })
      } else {
        const end = findClose(source, i)
        rules.push({
          conditions: stack.filter((entry) => entry.kind === 'at' && !entry.prelude.startsWith('@layer')).map((entry) => entry.prelude),
          layer: stack.find((entry) => entry.prelude.startsWith('@layer'))?.prelude.slice(7).trim(),
          selector: prelude,
          declarations: parseDeclarations(source.slice(i + 1, end)),
        })
        i = end + 1
        continue
      }
    } else if (char === '}') {
      stack.pop()
      buffer = ''
    } else if (char === ';' && stack.length === 0) {
      buffer = ''
    } else {
      buffer += char
    }
    i++
  }
  return rules
}

function findClose(source, open) {
  let depth = 0
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++
    else if (source[i] === '}' && --depth === 0) return i
  }
  throw new Error('Unbalanced braces')
}

function parseDeclarations(body) {
  const declarations = []
  let depth = 0
  let current = ''
  for (const char of `${body};`) {
    if (char === '(') depth++
    if (char === ')') depth--
    if (char === ';' && depth === 0) {
      const colon = current.indexOf(':')
      if (colon > 0) declarations.push([current.slice(0, colon).trim(), current.slice(colon + 1).trim()])
      current = ''
    } else {
      current += char
    }
  }
  return declarations
}

// --- cascade for <html> ------------------------------------------------------

// Specificity of the selectors this package emits, for <html data-theme={theme}>.
function match(selector, theme) {
  let best = -1
  for (const part of splitTop(selector, ',').map((s) => s.trim())) {
    let specificity = -1
    if (part === ':root') specificity = 10
    else if (part === ':where([data-theme])') specificity = theme ? 0 : -1
    else {
      const themed = /^:is\(:root:not\(\[data-theme\]\), \[data-theme="([\w-]+)"\]\)$/.exec(part)
      if (!themed) throw new Error(`Unexpected selector ${part}`)
      specificity = theme === undefined || theme === themed[1] ? 20 : -1
    }
    best = Math.max(best, specificity)
  }
  return best
}

const CONDITIONS = {
  '@media (pointer: coarse)': 'pointer-coarse',
  '@media (color-gamut: p3)': 'gamut-p3',
  '@media (color-gamut: rec2020)': 'gamut-rec2020',
  '@supports (color: contrast-color(red))': 'contrast-color',
  '@media (prefers-reduced-motion: reduce)': 'reduced-motion',
  '@media (prefers-contrast: more)': 'contrast-more',
  '@media (prefers-reduced-transparency: reduce)': 'reduced-transparency',
  '@media (forced-colors: active)': 'forced-colors',
}

// sheets: parsed rule lists in load order. context: { theme, variants: Set }.
export function computeEnv(sheets, { theme, variants = new Set() } = {}) {
  const winners = new Map()
  let order = 0
  for (const rules of sheets) {
    for (const rule of rules) {
      order++
      const active = rule.conditions.every((condition) => {
        const variant = CONDITIONS[condition]
        if (!variant) throw new Error(`Unexpected condition ${condition}`)
        return variants.has(variant)
      })
      if (!active) continue
      const specificity = match(rule.selector, theme)
      if (specificity < 0) continue
      for (const [name, value] of rule.declarations) {
        const previous = winners.get(name)
        if (!previous || specificity > previous.specificity || specificity === previous.specificity && order >= previous.order) {
          winners.set(name, { value, specificity, order })
        }
      }
    }
  }
  return new Map([...winners].map(([name, { value }]) => [name, value]))
}

// --- values ----------------------------------------------------------------

function splitTop(text, separator) {
  const parts = []
  let depth = 0
  let current = ''
  for (const char of text) {
    if (char === '(') depth++
    if (char === ')') depth--
    if (char === separator && depth === 0) {
      parts.push(current)
      current = ''
    } else {
      current += char
    }
  }
  parts.push(current)
  return parts
}

// Substitutes var() references (with fallbacks) like computed-value time does.
export function substitute(value, env, seen = new Set()) {
  let result = ''
  let i = 0
  while (i < value.length) {
    const start = value.indexOf('var(', i)
    if (start === -1) {
      result += value.slice(i)
      break
    }
    result += value.slice(i, start)
    let depth = 0
    let end = start + 3
    for (; end < value.length; end++) {
      if (value[end] === '(') depth++
      if (value[end] === ')' && --depth === 0) break
    }
    const [name, ...fallback] = splitTop(value.slice(start + 4, end), ',')
    const key = name.trim()
    if (seen.has(key)) throw new Error(`Cycle through ${key}`)
    const own = env.get(key)
    if (own !== undefined) result += substitute(own, env, new Set([...seen, key]))
    else if (fallback.length) result += substitute(fallback.join(',').trim(), env, seen)
    else throw new Error(`Undefined ${key}`)
    i = end + 1
  }
  return result
}

export const SYSTEM_COLORS = new Set([
  'canvas', 'canvastext', 'linktext', 'visitedtext', 'activetext', 'buttonface', 'buttontext', 'buttonborder',
  'field', 'fieldtext', 'highlight', 'highlighttext', 'selecteditem', 'selecteditemtext', 'mark', 'marktext', 'graytext', 'accentcolor', 'accentcolortext',
])

// Evaluates a substituted color expression for a scheme ('light' | 'dark').
export function evaluateColor(expression, scheme) {
  const text = expression.trim()
  const fn = /^([a-z-]+)\(([\s\S]*)\)$/i.exec(text)
  if (!fn) {
    const lower = text.toLowerCase()
    if (SYSTEM_COLORS.has(lower)) throw new Error(`System color ${text} has no fixed value`)
    const color = parseColor(lower)
    if (!color) throw new Error(`Cannot parse color "${text}"`)
    return toRgb(color)
  }
  const [, name, body] = fn
  const args = splitTop(body, ',').map((arg) => arg.trim())
  switch (name.toLowerCase()) {
    case 'light-dark': return evaluateColor(scheme === 'dark' ? args[1] : args[0], scheme)
    case 'oklch': return toRgb(oklchFrom(body))
    case 'color-mix': return colorMix(args, scheme)
    case 'contrast-color': {
      const background = evaluateColor(args[0], scheme)
      const white = { mode: 'rgb', r: 1, g: 1, b: 1 }
      const black = { mode: 'rgb', r: 0, g: 0, b: 0 }
      return wcagContrast(white, background) >= wcagContrast(black, background) ? white : black
    }
    default: {
      const color = parseColor(text)
      if (!color) throw new Error(`Unsupported color function ${name}()`)
      return toRgb(color)
    }
  }
}

function oklchFrom(body) {
  const [channels, alphaPart] = splitTop(body, '/')
  const parts = splitTop(channels.trim().replace(/\s+/g, ' '), ' ').filter(Boolean)
  if (parts.length !== 3) throw new Error(`oklch() needs 3 channels: ${body}`)
  const [l, c, h] = parts.map((part) => (part === 'none' ? { value: 0, unit: '' } : evaluateNumber(part)))
  const alpha = alphaPart === undefined ? 1 : fraction(evaluateNumber(alphaPart.trim()))
  return { mode: 'oklch', l: l.unit === '%' ? l.value / 100 : l.value, c: c.unit === '%' ? c.value * 0.004 : c.value, h: h.value, alpha }
}

const fraction = ({ value, unit }) => (unit === '%' ? value / 100 : value)

function colorMix(args, scheme) {
  const [space, ...colors] = args
  if (!/^in oklab$/i.test(space)) throw new Error(`Only color-mix(in oklab, …) is supported, got ${space}`)
  const items = colors.map((arg) => {
    const parts = splitTop(arg.replace(/\s+/g, ' ').trim(), ' ')
    const percentIndex = parts.findIndex((part) => /%\)?$/.test(part) && !/^[a-z-]+\(/i.test(part) || part.startsWith('calc('))
    const percent = percentIndex === -1 ? undefined : evaluateNumber(parts[percentIndex]).value
    const colorText = parts.filter((_, i) => i !== percentIndex).join(' ')
    return { color: evaluateColor(colorText, scheme), percent }
  })
  let [p1, p2] = items.map((item) => item.percent)
  if (p1 === undefined && p2 === undefined) [p1, p2] = [50, 50]
  else if (p1 === undefined) p1 = 100 - p2
  else if (p2 === undefined) p2 = 100 - p1
  const sum = p1 + p2
  const multiplier = Math.min(sum, 100) / 100
  const [w1, w2] = [p1 / sum, p2 / sum]
  const [a, b] = items.map(({ color }) => ({ ...toOklab(color), alpha: color.alpha ?? 1 }))
  const alpha = a.alpha * w1 + b.alpha * w2
  const channel = (key) => (alpha === 0 ? 0 : (a[key] * a.alpha * w1 + b[key] * b.alpha * w2) / alpha)
  return toRgb({ mode: 'oklab', l: channel('l'), a: channel('a'), b: channel('b'), alpha: alpha * multiplier })
}

// Minimal calc(): numbers and percentages with + - * / and parentheses.
export function evaluateNumber(text) {
  const tokens = text.replace(/calc\(/g, '(').match(/-?\d*\.?\d+(?:e-?\d+)?[a-z%]*|[()+\-*/]/gi)
  if (!tokens) throw new Error(`Not a number: ${text}`)
  let position = 0
  const read = (value) => {
    const [, number, unit] = /^(-?\d*\.?\d+(?:e-?\d+)?)([a-z%]*)$/i.exec(value)
    return { value: Number(number), unit }
  }
  const primary = () => {
    const token = tokens[position++]
    if (token === '(') {
      const value = sum()
      position++
      return value
    }
    if (token === '-') {
      const value = primary()
      return { ...value, value: -value.value }
    }
    return read(token)
  }
  const product = () => {
    let left = primary()
    while (tokens[position] === '*' || tokens[position] === '/') {
      const op = tokens[position++]
      const right = primary()
      left = op === '*'
        ? { value: left.value * right.value, unit: left.unit || right.unit }
        : { value: left.value / right.value, unit: left.unit }
    }
    return left
  }
  const sum = () => {
    let left = product()
    while (tokens[position] === '+' || tokens[position] === '-') {
      const op = tokens[position++]
      const right = product()
      left = { value: op === '+' ? left.value + right.value : left.value - right.value, unit: left.unit || right.unit }
    }
    return left
  }
  return sum()
}

// Source-over compositing in gamma-encoded sRGB, as browsers paint.
export function composite(top, bottom) {
  const [t, b] = [toRgb(top), toRgb(bottom)]
  const ta = t.alpha ?? 1
  const ba = b.alpha ?? 1
  const alpha = ta + ba * (1 - ta)
  const channel = (key) => (alpha === 0 ? 0 : (t[key] * ta + b[key] * ba * (1 - ta)) / alpha)
  return { mode: 'rgb', r: channel('r'), g: channel('g'), b: channel('b'), alpha }
}

export function resolveColor(env, name, scheme) {
  return evaluateColor(substitute(`var(${name})`, env), scheme)
}
