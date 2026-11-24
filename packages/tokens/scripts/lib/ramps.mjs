// Generates the 12-step OKLCH ramps from the recipe in reference.tokens.json.
//
// Every ramp shares one lightness per step (so step N reads equally bright in every
// hue) and scales chroma per step with a curve that peaks at the solid step.
// - gray and accent derive at runtime from their hue/chroma inputs, so a brand
//   theme changes two numbers and the whole ramp follows;
// - status ramps are static: chroma is capped inside the sRGB gamut per step, so
//   every hue keeps the same proportion of what it can actually reach.

import { converter, displayable, formatHex, inGamut, wcagContrast } from 'culori'
import { num } from './css.mjs'

const toRgb = converter('rgb')
const toOklab = converter('oklab')
const STEPS = 12

const GAMUTS = { srgb: displayable, p3: inGamut('p3'), rec2020: inGamut('rec2020') }

/** The largest OKLCH chroma at lightness `l` and hue `h` that stays inside `gamut`. */
export function maxChroma(l, h, gamut = 'srgb') {
  const inside = GAMUTS[gamut]
  let lo = 0
  let hi = 0.6
  for (let i = 0; i < 32; i++) {
    const mid = (lo + hi) / 2
    if (inside({ mode: 'oklch', l, c: mid, h })) lo = mid
    else hi = mid
  }
  return lo
}

/** The wide-gamut tiers of the recipe, widest last: [['p3', boost], ['rec2020', boost]]. */
const tiersOf = (recipe) => Object.entries(recipe.tiers ?? {}).filter(([name]) => name in GAMUTS && name !== 'srgb').map(([name, tier]) => [name, tier.boost])

export const oklch = (l, c, h, alpha = 1) => ({ mode: 'oklch', l, c, h, alpha })

export function dtcgColor({ l, c, h, alpha = 1 }) {
  const color = { colorSpace: 'oklch', components: [round(l, 4), round(c, 4), c === 0 ? 0 : round(h, 2)] }
  if (alpha < 1) color.alpha = round(alpha, 3)
  color.hex = formatHex(toRgb({ mode: 'oklch', l, c, h }))
  return color
}

const round = (value, digits) => Number(value.toFixed(digits))

const chromaCss = (input, factor) => {
  if (factor === 0) return '0'
  if (factor === 1) return `var(--${input})`
  return `calc(var(--${input}) * ${num(factor, 3)})`
}

const runtimeCss = (l, input, factor, hueInput, alpha = 1) =>
  `oklch(${num(l, 4)} ${chromaCss(input, factor)} var(--${hueInput})${alpha < 1 ? ` / ${num(alpha, 3)}` : ''})`

// Alpha that makes `ink` over `backdrop` land on the target lightness.
// Browsers composite in gamma-encoded sRGB, so the search does too.
function solveAlpha(ink, backdrop, targetL) {
  const [fg, bg] = [toRgb(ink), toRgb(backdrop)]
  const lightnessAt = (a) => toOklab({ mode: 'rgb', r: fg.r * a + bg.r * (1 - a), g: fg.g * a + bg.g * (1 - a), b: fg.b * a + bg.b * (1 - a) }).l
  const [from, to] = [lightnessAt(0), lightnessAt(1)]
  const wanted = (targetL - from) / (to - from)
  if (wanted <= 0) return 0
  if (wanted >= 1) return 1
  let lo = 0
  let hi = 1
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    if ((lightnessAt(mid) - from) / (to - from) < wanted) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

function schemeValues(recipe, schemeKey) {
  const scheme = schemeKey === 'normal' ? recipe.lightness : recipe.lightness['contrast-more']
  return { light: scheme.light, dark: scheme.dark }
}

// Returns { gray: {...}, accent: {...}, red: {...}, ... } DTCG groups.
// themes: the input values of every shipped theme ({ 'accent.hue': 266, ... });
// the first one resolves the informational $value of runtime ramps.
export function generateRamps(recipe, themes) {
  const [inputs] = themes
  const groups = {}
  const lightness = { normal: schemeValues(recipe, 'normal'), more: schemeValues(recipe, 'more') }
  const check = (name, list) => {
    if (!Array.isArray(list) || list.length !== STEPS) throw new Error(`Ramp recipe: ${name} needs ${STEPS} values`)
  }
  for (const mode of Object.values(lightness)) for (const [scheme, list] of Object.entries(mode)) check(`lightness.${scheme}`, list)

  for (const [name, spec] of Object.entries(recipe.runtime)) {
    const curve = recipe.curves[spec.curve]
    check(`curves.${spec.curve}.light`, curve.light)
    check(`curves.${spec.curve}.dark`, curve.dark)
    const hue = inputs[spec.hue]
    const chroma = inputs[spec.chroma]
    const [hueVar, chromaVar] = [spec.hue, spec.chroma].map((path) => path.replace('.', '-'))
    // The curve is the intent; where a shipped theme's hue cannot reach it inside
    // the gamut at a step's lightness, the factor is capped so every theme stays in it.
    // A wide tier asks for `boost` times the intent, capped inside its own gamut.
    const factor = (mode, scheme, i, gamut = 'srgb', boost = 1) => {
      const l = lightness[mode][scheme][i]
      let value = curve[scheme][i] * boost
      for (const theme of themes) {
        const c = theme[spec.chroma]
        if (c > 0) value = Math.min(value, (recipe.gamut * maxChroma(l, theme[spec.hue], gamut)) / c)
      }
      return Number(value.toFixed(3))
    }
    const tiers = spec.wide ? tiersOf(recipe) : []
    const group = {
      $type: 'color',
      $description: spec.description,
    }
    for (let i = 0; i < STEPS; i++) {
      const formula = (mode, gamut = 'srgb', boost = 1) => {
        const { light, dark } = lightness[mode]
        return `light-dark(${runtimeCss(light[i], chromaVar, factor(mode, 'light', i, gamut, boost), hueVar)}, ${runtimeCss(dark[i], chromaVar, factor(mode, 'dark', i, gamut, boost), hueVar)})`
      }
      const wide = Object.fromEntries(tiers.map(([gamut, boost]) => [`gamut-${gamut}`, { css: formula('normal', gamut, boost) }]))
      group[String(i + 1)] = {
        $value: dtcgColor(oklch(lightness.normal.light[i], chroma * factor('normal', 'light', i), hue)),
        $extensions: {
          ui: {
            dark: dtcgColor(oklch(lightness.normal.dark[i], chroma * factor('normal', 'dark', i), hue)),
            css: formula('normal'),
            when: { ...wide, 'contrast-more': { css: formula('more') } },
          },
        },
      }
    }
    if (spec.alpha) Object.assign(group, alphaSteps(recipe, spec, curve, lightness, { hue, chroma, hueVar, chromaVar }))
    groups[name] = group
  }

  for (const [name, spec] of Object.entries(recipe.static)) {
    const curve = recipe.curves[spec.curve ?? 'accent']
    const group = { $type: 'color', $description: spec.description }
    // Solid steps (9, 10) carry white text: where a hue is lighter than the table
    // allows, step its lightness down until the text passes.
    const color = (l, factor, step, gamut = 'srgb', boost = 1) => {
      let lightnessValue = l
      const make = () => oklch(lightnessValue, Math.min(spec.chroma * factor * boost, recipe.gamut * maxChroma(lightnessValue, spec.hue, gamut)), spec.hue)
      if (recipe.solidText && (step === 8 || step === 9)) {
        // White text must pass, and must beat black, so contrast-color() keeps white on the fill and
        // its hover step. Wide tiers keep a margin: themes may use a near-white instead of white.
        const target = gamut === 'srgb' ? recipe.solidText : recipe.solidText + 0.15
        const passes = () => wcagContrast(make(), WHITE) >= target && wcagContrast(make(), WHITE) >= wcagContrast(make(), BLACK)
        while (!passes()) lightnessValue -= 0.0025
      }
      return make()
    }
    for (let i = 0; i < STEPS; i++) {
      const wide = Object.fromEntries(
        tiersOf(recipe).map(([gamut, boost]) => [
          `gamut-${gamut}`,
          {
            value: dtcgColor(color(lightness.normal.light[i], curve.light[i], i, gamut, boost)),
            dark: dtcgColor(color(lightness.normal.dark[i], curve.dark[i], i, gamut, boost)),
          },
        ]),
      )
      group[String(i + 1)] = {
        $value: dtcgColor(color(lightness.normal.light[i], curve.light[i], i)),
        $extensions: {
          ui: {
            dark: dtcgColor(color(lightness.normal.dark[i], curve.dark[i], i)),
            when: {
              ...wide,
              'contrast-more': {
                value: dtcgColor(color(lightness.more.light[i], curve.light[i], i)),
                dark: dtcgColor(color(lightness.more.dark[i], curve.dark[i], i)),
              },
            },
          },
        },
      }
    }
    groups[name] = group
  }
  return groups
}

const WHITE = { mode: 'rgb', r: 1, g: 1, b: 1 }
const BLACK = { mode: 'rgb', r: 0, g: 0, b: 0 }

// Translucent neutrals: ink over the backdrop lands on the solid step's lightness.
// Light mode composites over white (surfaces), dark mode over step 1 (the page).
function alphaSteps(recipe, spec, curve, lightness, { hue, chroma, hueVar, chromaVar }) {
  const { ink } = recipe.alpha
  const steps = {}
  const solve = (mode) => {
    const { light, dark } = lightness[mode]
    const lightInk = oklch(ink.light[0], chroma * ink.light[1], hue)
    const darkInk = oklch(ink.dark[0], chroma * ink.dark[1], hue)
    const white = oklch(1, 0, 0)
    const darkPage = oklch(dark[0], chroma * curve.dark[0], hue)
    return Array.from({ length: STEPS }, (_, i) => ({
      light: solveAlpha(lightInk, white, light[i]),
      dark: i === 0 ? 0 : solveAlpha(darkInk, darkPage, dark[i]),
    }))
  }
  const alphas = { normal: solve('normal'), more: solve('more') }
  const formula = (mode, i) => {
    const { light, dark } = alphas[mode][i]
    return `light-dark(${runtimeCss(ink.light[0], chromaVar, ink.light[1], hueVar, light)}, ${runtimeCss(ink.dark[0], chromaVar, ink.dark[1], hueVar, dark)})`
  }
  for (let i = 0; i < STEPS; i++) {
    const { light, dark } = alphas.normal[i]
    steps[`a${i + 1}`] = {
      $value: dtcgColor(oklch(ink.light[0], chroma * ink.light[1], hue, light)),
      $extensions: {
        ui: {
          dark: dtcgColor(oklch(ink.dark[0], chroma * ink.dark[1], hue, dark)),
          css: formula('normal', i),
          when: { 'contrast-more': { css: formula('more', i) } },
        },
      },
    }
  }
  return steps
}
