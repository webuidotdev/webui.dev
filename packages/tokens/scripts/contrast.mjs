#!/usr/bin/env node
// WCAG 2 contrast gate for the built tokens (reads dist/, so run build.mjs first).
// Every pair is measured as rendered: translucent layers are composited over the
// surface they sit on, in both color schemes, for every theme, with and without
// prefers-contrast: more, and with and without contrast-color() support.
//
//   text  >= 4.5:1   UI (borders, focus, fills) >= 3:1   info: reported, not gated
//
// Also checks that prefers-contrast: more widens key pairs by 15 lightness points, measures
// the wide-gamut tiers (color-gamut: p3, rec2020) and fails on ramp colors outside the gamut
// of the display they are meant for. Try brand inputs without editing files:
//   node scripts/contrast.mjs --accent-hue=30 --accent-chroma=0.18 [--theme=default]

import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { converter, displayable, inGamut, wcagContrast } from 'culori'
import { composite, computeEnv, evaluateColor, parseStylesheet, substitute } from './lib/evaluate.mjs'
import { maxChroma } from './lib/ramps.mjs'
import { THEMES } from './lib/tokens.mjs'

const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist')
const toOklab = converter('oklab')
const toOklch = converter('oklch')

const args = Object.fromEntries(process.argv.slice(2).filter((arg) => arg.startsWith('--')).map((arg) => {
  const [key, value = 'true'] = arg.slice(2).split('=')
  return [key, value]
}))
const inputs = ['accent-hue', 'accent-chroma', 'gray-hue', 'gray-chroma'].filter((key) => key in args)
const themes = args.theme ? args.theme.split(',') : THEMES

const rules = [
  parseStylesheet(await readFile(join(dist, 'tokens.css'), 'utf8')),
  ...await Promise.all(THEMES.map(async (name) => parseStylesheet(await readFile(join(dist, 'themes', `${name}.css`), 'utf8')))),
]

// --- pairs -----------------------------------------------------------------------

const SURFACES = ['bg-page', 'bg-surface', 'bg-raised', 'bg-sunken']
const STATUSES = ['danger', 'warning', 'success', 'info']
const pairs = []
const add = (kind, fg, bg, over) => pairs.push({ kind, fg, bg, over })

for (const bg of SURFACES) {
  add('text', 'text-primary', bg)
  add('text', 'text-secondary', bg)
  add('text', 'text-link', bg)
  add('ui', 'border-strong', bg)
  add('ui', 'border-focus', bg)
}
for (const layer of ['bg-hover', 'bg-active', 'bg-selected']) {
  add('text', 'text-primary', layer, 'bg-surface')
  add('text', 'text-secondary', layer, 'bg-surface')
}
add('text', 'accent-text', 'bg-selected', 'bg-surface')
add('ui', 'border-focus', 'bg-hover', 'bg-surface')
add('text', 'text-primary', 'accent-subtle-bg')
add('text', 'accent-text', 'accent-subtle-bg')
add('text', 'accent-text', 'bg-page')
add('text', 'accent-text', 'bg-surface')
add('text', 'text-inverse', 'bg-inverse')
for (const role of ['accent', ...STATUSES]) {
  add('text', `text-on-${role}`, `${role}-solid`)
  add('text', `text-on-${role}`, `${role}-solid-hover`)
  // Soft controls keep the role's text color while their tint deepens on hover and press.
  add('text', `${role}-text`, `${role}-subtle-bg-hover`)
  add('text', `${role}-text`, `${role}-subtle-bg-active`)
}
for (const fill of ['accent-solid', ...STATUSES.map((s) => `${s}-solid`)]) {
  add('ui', fill, 'bg-page')
  add('ui', fill, 'bg-surface')
}
for (const status of STATUSES) {
  add('text', `${status}-text`, 'bg-page')
  add('text', `${status}-text`, 'bg-surface')
  add('text', `${status}-text`, `${status}-subtle-bg`)
  add('text', 'text-primary', `${status}-subtle-bg`)
}
for (const material of ['material-surface', 'material-raised', 'material-overlay', 'material-glass']) {
  add('text', 'text-primary', material, 'bg-page')
  add('text', 'text-primary', material, 'content-dark')
  add('text', 'text-primary', material, 'content-light')
}
for (const material of ['material-raised', 'material-overlay']) {
  add('text', 'text-secondary', material, 'bg-page')
  add('text', 'text-secondary', material, 'content-dark')
  add('text', 'text-secondary', material, 'content-light')
}
add('info', 'text-secondary', 'material-glass', 'content-dark')
add('info', 'text-disabled', 'bg-page')
for (const border of ['border-default', 'border-subtle', 'border-separator']) add('info', border, 'bg-page')
add('info', 'accent-border', 'bg-page')

// Pairs that prefers-contrast: more must separate by 15 more lightness points.
const separation = [
  ['text-secondary', 'bg-page'], ['text-secondary', 'bg-surface'], ['accent-text', 'bg-page'],
  ['border-subtle', 'bg-page'], ['border-default', 'bg-page'], ['border-strong', 'bg-page'], ['border-focus', 'bg-page'],
  ...STATUSES.map((s) => [`${s}-text`, 'bg-page']),
]

const MIN = { text: 4.5, ui: 3, info: 0 }
const FIXED = { 'content-dark': 'oklch(0 0 0)', 'content-light': 'oklch(1 0 0)' }

// --- evaluation --------------------------------------------------------------------

function environment(theme, variants) {
  const env = computeEnv(rules, { theme, variants: new Set(variants) })
  for (const key of inputs) env.set(`--${key}`, args[key])
  return env
}

const color = (env, name, scheme) => evaluateColor(FIXED[name] ?? substitute(`var(--${name.startsWith('material') ? name : `color-${name}`})`, env), scheme)

function measure(env, { fg, bg, over }, scheme) {
  let back = color(env, bg, scheme)
  if (over) back = composite(back, color(env, over, scheme))
  else if ((back.alpha ?? 1) < 1) back = composite(back, color(env, 'bg-page', scheme))
  const front = composite(color(env, fg, scheme), back)
  return { ratio: wcagContrast(front, back), front, back }
}

const columns = themes.flatMap((theme) => ['light', 'dark'].map((scheme) => ({ theme, scheme })))
const modes = [
  { name: 'normal', variants: [] },
  { name: 'prefers-contrast: more', variants: ['contrast-more'] },
  // A Rec2020 display matches both gamut queries.
  { name: 'color-gamut: p3', variants: ['gamut-p3'] },
  { name: 'color-gamut: rec2020', variants: ['gamut-p3', 'gamut-rec2020'] },
]
const failures = []
let checked = 0

const pad = (text, width) => String(text).padEnd(width)
const label = ({ fg, bg, over }) => `${fg} on ${bg}${over ? ` over ${over}` : ''}`
const width = Math.max(...pairs.map((pair) => label(pair).length)) + 2

for (const mode of modes) {
  console.log(`\nWCAG contrast, ${mode.name}${inputs.length ? ` (inputs: ${inputs.map((k) => `--${k}: ${args[k]}`).join(', ')})` : ''}`)
  console.log(`${pad('pair', width)}${pad('min', 6)}${columns.map(({ theme, scheme }) => pad(`${theme} ${scheme}`, 14)).join('')}`)
  const envs = Object.fromEntries(themes.map((theme) => [theme, {
    modern: environment(theme, [...mode.variants, 'contrast-color']),
    fallback: environment(theme, mode.variants),
  }]))
  for (const pair of pairs) {
    const cells = columns.map(({ theme, scheme }) => {
      // Text on solid fills is measured with and without contrast-color(); the worse counts.
      const variants = pair.fg.startsWith('text-on-') ? ['modern', 'fallback'] : ['modern']
      const ratio = Math.min(...variants.map((v) => measure(envs[theme][v], pair, scheme).ratio))
      checked++
      const ok = ratio >= MIN[pair.kind]
      if (!ok) failures.push(`${mode.name} · ${theme} ${scheme} · ${label(pair)}: ${ratio.toFixed(2)} < ${MIN[pair.kind]}`)
      return pad(`${ratio.toFixed(2)}${ok ? '' : ' ✗'}`, 14)
    })
    console.log(`${pad(label(pair), width)}${pad(pair.kind === 'info' ? 'info' : MIN[pair.kind], 6)}${cells.join('')}`)
  }
}

// --- prefers-contrast: more separation -------------------------------------------

console.log('\nprefers-contrast: more, lightness separation gained (points, min 15 or a gap of 80+)')
console.log(`${pad('pair', width)}${columns.map(({ theme, scheme }) => pad(`${theme} ${scheme}`, 14)).join('')}`)
const gap = (env, [fg, bg], scheme) => Math.abs(toOklab(color(env, fg, scheme)).l - toOklab(color(env, bg, scheme)).l) * 100
for (const pair of separation) {
  const cells = columns.map(({ theme, scheme }) => {
    const before = gap(environment(theme, ['contrast-color']), pair, scheme)
    const after = gap(environment(theme, ['contrast-color', 'contrast-more']), pair, scheme)
    const gained = after - before
    checked++
    const ok = gained >= 14.5 || after >= 80
    if (!ok) failures.push(`separation · ${theme} ${scheme} · ${pair.join(' on ')}: +${gained.toFixed(1)} (gap ${after.toFixed(1)})`)
    return pad(`+${gained.toFixed(1)}${ok ? '' : ' ✗'}`, 14)
  })
  console.log(`${pad(pair.join(' on '), width)}${cells.join('')}`)
}

// --- gamut ---------------------------------------------------------------------------

// Each environment's ramps must stay inside the gamut of the display that environment is for.
const gamuts = [
  { name: 'sRGB', variants: ['contrast-color'], inside: displayable },
  { name: 'sRGB (more)', variants: ['contrast-color', 'contrast-more'], inside: displayable },
  { name: 'P3', variants: ['contrast-color', 'gamut-p3'], inside: inGamut('p3') },
  { name: 'Rec2020', variants: ['contrast-color', 'gamut-p3', 'gamut-rec2020'], inside: inGamut('rec2020') },
]
const clipped = new Set()
for (const theme of themes) {
  for (const gamut of gamuts) {
    const env = environment(theme, gamut.variants)
    for (const name of env.keys()) {
      if (!/^--(gray|accent|red|amber|green|blue)-a?\d+$/.test(name)) continue
      for (const scheme of ['light', 'dark']) {
        const value = evaluateColor(substitute(`var(${name})`, env), scheme)
        if (!gamut.inside({ ...toOklch(value), alpha: 1 })) clipped.add(`${theme} ${gamut.name} ${scheme} ${name}`)
      }
    }
  }
}
console.log(clipped.size ? `\nOutside their display's gamut (browsers clip these): ${[...clipped].join(', ')}` : '\nEvery ramp color is inside the gamut of the display it is meant for.')
if (clipped.size && !inputs.length) failures.push(`${clipped.size} ramp colors outside their gamut`)

// The largest chroma input that keeps a runtime ramp inside sRGB for its hue, read
// from the lightness and chroma factor of every step (normal and contrast-more).
function chromaLimit(ramp, hue, theme) {
  let limit = Infinity
  for (const variants of [[], ['contrast-more']]) {
    const env = environment(theme, variants)
    for (let step = 1; step <= 12; step++) {
      const css = env.get(`--${ramp}-${step}`) ?? ''
      const pattern = new RegExp(`oklch\\(([\\d.]+) (?:calc\\(var\\(--${ramp}-chroma\\) \\* ([\\d.]+)\\)|var\\(--${ramp}-chroma\\))`, 'g')
      for (const [, l, factor = '1'] of css.matchAll(pattern)) limit = Math.min(limit, maxChroma(Number(l), hue) / Number(factor))
    }
  }
  return limit
}
for (const ramp of ['accent', 'gray']) {
  if (!inputs.includes(`${ramp}-hue`) && !inputs.includes(`${ramp}-chroma`)) continue
  for (const theme of themes) {
    const env = environment(theme, [])
    const hue = Number(substitute(`var(--${ramp}-hue)`, env))
    const chroma = Number(substitute(`var(--${ramp}-chroma)`, env))
    const limit = chromaLimit(ramp, hue, theme)
    console.log(`${theme}: --${ramp}-hue ${hue} stays inside sRGB up to --${ramp}-chroma ${limit.toFixed(3)}${chroma > limit ? ` (now ${chroma}: lower it)` : ''}.`)
  }
}

// One color, one meaning: an accent within 15° of a status hue reads as that status.
for (const theme of themes) {
  const env = environment(theme, [])
  const hueOf = (name) => toOklch(evaluateColor(substitute(`var(--${name}-9)`, env), 'light'))
  const accent = hueOf('accent')
  if ((accent.c ?? 0) < 0.03) continue
  for (const status of ['red', 'amber', 'green', 'blue']) {
    const distance = Math.abs(((accent.h - hueOf(status).h + 540) % 360) - 180)
    if (distance < 15) console.log(`Warning: ${theme} accent hue is ${distance.toFixed(0)}° from --${status}-*; the accent will read as that status. Move one of them.`)
  }
}

console.log(`\n${checked} measurements across ${themes.length} theme(s) × 2 schemes × ${modes.length} modes (normal, more contrast, P3, Rec2020).`)
if (failures.length) {
  console.log(`\n${failures.length} failing:\n  ${failures.join('\n  ')}`)
  process.exit(1)
}
console.log('All pairs pass.')
