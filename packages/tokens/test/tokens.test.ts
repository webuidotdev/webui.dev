/// <reference types="vite/client" />
// The built tokens in real engines: every color resolves to the value the build computed,
// every token is valid for the property it is meant for, themes apply to subtrees and
// nest, brand inputs re-derive ramps, and the media variants switch the right tokens.
import { converter, differenceEuclidean, parse, wcagContrast } from 'culori'
import { afterEach, beforeAll, describe, expect, test } from 'vitest'
import { commands } from 'vitest/browser'
import tokensCss from '../dist/tokens.css?raw'
import defaultCss from '../dist/themes/default.css?raw'
import flatThemeCss from '../dist/themes/flat.css?raw'
import depthCss from '../dist/themes/depth.css?raw'
import monoCss from '../dist/themes/mono.css?raw'
import flat from '../dist/tokens.json'
import meta from '../dist/tokens.meta.json'
import type { MediaOptions } from './commands'

declare module 'vitest/browser' {
  interface BrowserCommands {
    emulateMedia: (options: MediaOptions) => Promise<string[]>
  }
}

const THEMES = ['default', 'flat', 'depth', 'mono'] as const
const SCHEMES = ['light', 'dark'] as const
const tokens: Record<string, string> = flat // explicit: JSON import types keys as literals
const toOklch = converter('oklch')
const difference = differenceEuclidean('oklab')

const sheet = (css: string) => {
  const result = new CSSStyleSheet()
  result.replaceSync(css)
  return result
}
const allSheets = [tokensCss, defaultCss, flatThemeCss, depthCss, monoCss].map(sheet)

beforeAll(() => {
  document.adoptedStyleSheets = allSheets
})

afterEach(async () => {
  document.body.replaceChildren()
  document.adoptedStyleSheets = allSheets
  await commands.emulateMedia({})
})

function probe({ theme, scheme, style }: { theme?: string, scheme?: string, style?: string } = {}) {
  const host = document.createElement('div')
  if (theme) host.dataset.theme = theme
  if (scheme) host.style.colorScheme = scheme
  if (style) host.style.cssText += style
  const element = document.createElement('div')
  host.append(element)
  document.body.append(host)
  return element
}

function computed(element: HTMLElement, property: string, value: string) {
  element.style.setProperty(property, value)
  return getComputedStyle(element).getPropertyValue(property)
}

function colorOf(element: HTMLElement, name: string) {
  const color = parse(computed(element, 'color', `var(${name})`))
  if (!color) throw new Error(`${name} did not resolve to a color`)
  return color
}

const custom = (element: HTMLElement, name: string) => getComputedStyle(element).getPropertyValue(name).trim()

describe('contract', () => {
  const range = (prefix: string, count = 12) => Array.from({ length: count }, (_, i) => `${prefix}${i + 1}`)
  const names = [
    ...['gray', 'accent', 'red', 'amber', 'green', 'blue'].flatMap((ramp) => range(`--${ramp}-`)),
    ...range('--gray-a'), '--accent-hue', '--accent-chroma',
    ...['page', 'surface', 'raised', 'sunken', 'overlay', 'hover', 'active', 'selected'].map((n) => `--color-bg-${n}`),
    ...['primary', 'secondary', 'disabled', 'inverse', 'on-accent', 'link'].map((n) => `--color-text-${n}`),
    ...['subtle', 'default', 'strong', 'focus', 'separator'].map((n) => `--color-border-${n}`),
    ...['accent', 'danger', 'warning', 'success', 'info'].flatMap((role) => ['subtle-bg', 'border', 'solid', 'solid-hover', 'text'].map((n) => `--color-${role}-${n}`)),
    '--color-danger-border-strong',
    '--font-sans', '--font-mono',
    ...['display', 'title', 'heading', 'body', 'caption', 'control'].map((n) => `--text-${n}`),
    ...['display', 'title', 'heading', 'body', 'caption'].map((n) => `--leading-${n}`),
    '--weight-regular', '--weight-medium', '--weight-semibold', '--tracking-display', '--tracking-caps',
    ...['xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl', '4xl'].map((n) => `--text-${n}`), '--measure',
    '--space-unit', ...range('--space-', 9), ...range('--space-fluid-', 4), '--density',
    '--control-height-sm', '--control-height-md', '--control-height-lg', '--target-min', '--target-touch',
    ...['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl', 'full', 'conditional'].map((n) => `--radius-${n}`),
    '--shadow-border', '--shadow-border-hover', ...range('--shadow-', 5), '--shadow-color', '--shadow-strength',
    '--material-surface', '--material-raised', '--material-overlay', '--material-glass', '--glass-blur', '--glass-saturate',
    '--depth-raised', '--depth-raised-sheen', '--depth-sunken', '--depth-sunken-sheen',
    '--sound-volume', '--sound-pitch', '--haptic-tap', '--haptic-confirm', '--haptic-warning',
    ...['sm', 'md', 'lg', 'xl', '2xl'].map((n) => `--blur-${n}`),
    '--focus-ring-width', '--focus-ring-offset', '--focus-ring-color',
    '--ease-out', '--ease-in-out', '--ease-drawer',
    ...['instant', 'press', 'tooltip', 'menu', 'modal', 'sheet', 'toast', 'tab', 'exit-factor'].map((n) => `--duration-${n}`),
    '--spring-snappy', '--spring-default', '--spring-bounce', '--spring-release', '--spring-snappy-duration', '--spring-default-duration', '--spring-bounce-duration', '--spring-release-duration', '--stagger-step',
    '--press-scale', '--enter-scale', '--tooltip-scale', '--modal-scale',
    ...['sm', 'md', 'lg', 'xl', '2xl', 'prose', 'page'].map((n) => `--container-${n}`), '--z-sticky',
  ]

  test('defines every name in docs/contracts/tokens.md', () => {
    expect(names.filter((name) => !(name in tokens))).toEqual([])
  })

  test('uses the contract values', () => {
    expect({
      '--space-unit': tokens['--space-unit'],
      '--space-9': tokens['--space-9'],
      '--weight-semibold': tokens['--weight-semibold'],
      '--tracking-display': tokens['--tracking-display'],
      '--tracking-caps': tokens['--tracking-caps'],
      '--measure': tokens['--measure'],
      '--density': tokens['--density'],
      '--control-height-md': tokens['--control-height-md'],
      '--target-min': tokens['--target-min'],
      '--target-touch': tokens['--target-touch'],
      '--radius-conditional': tokens['--radius-conditional'],
      '--glass-blur': tokens['--glass-blur'],
      '--glass-saturate': tokens['--glass-saturate'],
      '--focus-ring-width': tokens['--focus-ring-width'],
      '--focus-ring-offset': tokens['--focus-ring-offset'],
      '--focus-ring-color': tokens['--focus-ring-color'],
      '--ease-out': tokens['--ease-out'],
      '--ease-in-out': tokens['--ease-in-out'],
      '--ease-drawer': tokens['--ease-drawer'],
      '--duration-press': tokens['--duration-press'],
      '--duration-tooltip': tokens['--duration-tooltip'],
      '--duration-menu': tokens['--duration-menu'],
      '--duration-modal': tokens['--duration-modal'],
      '--duration-sheet': tokens['--duration-sheet'],
      '--duration-toast': tokens['--duration-toast'],
      '--duration-tab': tokens['--duration-tab'],
      '--duration-exit-factor': tokens['--duration-exit-factor'],
      '--stagger-step': tokens['--stagger-step'],
      '--press-scale': tokens['--press-scale'],
      '--enter-scale': tokens['--enter-scale'],
      '--tooltip-scale': tokens['--tooltip-scale'],
      '--modal-scale': tokens['--modal-scale'],
      '--container-prose': tokens['--container-prose'],
      '--container-page': tokens['--container-page'],
      '--z-sticky': tokens['--z-sticky'],
    }).toEqual({
      '--space-unit': '0.25rem',
      '--space-9': '4rem',
      '--weight-semibold': '600',
      '--tracking-display': '-0.02em',
      '--tracking-caps': '0.05em',
      '--measure': '65ch',
      '--density': '1',
      '--control-height-md': '2.5rem',
      '--target-min': '24px',
      '--target-touch': '44px',
      '--radius-conditional': 'clamp(0px, calc(100vw - 100%) * 1e5, var(--radius-lg))',
      '--glass-blur': '20px',
      '--glass-saturate': '180%',
      '--focus-ring-width': '2px',
      '--focus-ring-offset': '2px',
      '--focus-ring-color': 'var(--color-border-focus)',
      '--ease-out': 'cubic-bezier(0.23, 1, 0.32, 1)',
      '--ease-in-out': 'cubic-bezier(0.77, 0, 0.175, 1)',
      '--ease-drawer': 'cubic-bezier(0.32, 0.72, 0, 1)',
      '--duration-press': '160ms',
      '--duration-tooltip': '125ms',
      '--duration-menu': '200ms',
      '--duration-modal': '250ms',
      '--duration-sheet': '500ms',
      '--duration-toast': '400ms',
      '--duration-tab': '250ms',
      '--duration-exit-factor': '0.75',
      '--stagger-step': '40ms',
      '--press-scale': '0.97',
      '--enter-scale': '0.95',
      '--tooltip-scale': '0.97',
      '--modal-scale': '0.96',
      '--container-prose': '65ch',
      '--container-page': '80rem',
      '--z-sticky': '1',
    })
    expect(Object.keys(tokens).filter((name) => name.startsWith('--ease-in') && name !== '--ease-in-out')).toEqual([])
    expect(tokens['--spring-default']).toMatch(/^linear\(0, .+, 1\)$/)
  })

  test('defines the tokens the CSS package needs beyond the contract', () => {
    const tints = ['accent', 'danger', 'warning', 'success', 'info'].flatMap((role) => ['hover', 'active'].map((state) => `--color-${role}-subtle-bg-${state}`))
    expect(tints.filter((name) => !(name in tokens))).toEqual([])
    expect({
      '--duration-hover': tokens['--duration-hover'],
      '--duration-spinner': tokens['--duration-spinner'],
      '--opacity-disabled': tokens['--opacity-disabled'],
      '--flow-space': tokens['--flow-space'],
      '--color-border-image': tokens['--color-border-image'],
      '--color-accent-subtle-bg-hover': tokens['--color-accent-subtle-bg-hover'],
      '--color-danger-subtle-bg-active': tokens['--color-danger-subtle-bg-active'],
      '--color-danger-border-strong': tokens['--color-danger-border-strong'],
    }).toEqual({
      '--duration-hover': '150ms',
      '--duration-spinner': '800ms',
      '--opacity-disabled': '0.5',
      '--flow-space': 'var(--space-4)',
      '--color-border-image': 'light-dark(oklch(0 0 0 / 0.1), oklch(1 0 0 / 0.1))',
      '--color-accent-subtle-bg-hover': 'var(--accent-4)',
      '--color-danger-subtle-bg-active': 'var(--red-5)',
      '--color-danger-border-strong': 'color-mix(in oklab, var(--red-9), var(--red-11) 50%)',
    })
  })
})

describe('colors', () => {
  const colors = meta.tokens.filter((token) => 'resolved' in token && token.resolved && !token.name.startsWith('--color-text-on-'))

  for (const theme of THEMES) {
    for (const scheme of SCHEMES) {
      test(`${theme} ${scheme}: every color resolves to its build-time value`, () => {
        const element = probe({ theme, scheme })
        const mismatches = []
        // The display's gamut picks the tier the browser applies (tokens.meta.json records each).
        const gamut = matchMedia('(color-gamut: rec2020)').matches ? 'rec2020' : matchMedia('(color-gamut: p3)').matches ? 'p3' : undefined
        for (const token of colors) {
          const values = token.resolved![theme][scheme]
          const expected = parse((gamut && values[gamut]) || values.oklch)!
          const actual = colorOf(element, token.name)
          const off = difference(actual, expected)
          const alpha = Math.abs((actual.alpha ?? 1) - (expected.alpha ?? 1))
          if (off > 0.004 || alpha > 0.01) mismatches.push(`${token.name}: ${computed(element, 'color', `var(${token.name})`)} vs ${(gamut && values[gamut]) || values.oklch}`)
        }
        expect(mismatches).toEqual([])
      })
    }
  }

  test('text on every solid fill is readable, with contrast-color() where supported', () => {
    const modern = CSS.supports('color', 'contrast-color(red)')
    const failures = []
    for (const theme of THEMES) {
      for (const scheme of SCHEMES) {
        const element = probe({ theme, scheme })
        for (const role of ['accent', 'danger', 'warning', 'success', 'info']) {
          const text = colorOf(element, `--color-text-on-${role}`)
          const fill = colorOf(element, `--color-${role}-solid`)
          const ratio = wcagContrast(text, fill)
          const { l } = toOklch(text)
          if (ratio < 4.5 || modern && l > 0.001 && l < 0.999) failures.push(`${theme} ${scheme} ${role}: ${ratio.toFixed(2)}, L ${l.toFixed(3)}`)
        }
      }
    }
    expect(failures).toEqual([])
  })

  test('the invalid edge sits further from every surface than the resting control border', () => {
    expect(invalidEdgeFailures()).toEqual([])
  })
})

/** Surfaces where the invalid edge is weaker than 3:1 or than the resting control border. */
function invalidEdgeFailures() {
  const failures = []
  for (const theme of THEMES) {
    for (const scheme of SCHEMES) {
      const element = probe({ theme, scheme })
      const edge = colorOf(element, '--color-danger-border-strong')
      const rest = colorOf(element, '--color-border-strong')
      for (const surface of ['page', 'surface', 'raised', 'sunken']) {
        const bg = colorOf(element, `--color-bg-${surface}`)
        const ratio = wcagContrast(edge, bg)
        const resting = wcagContrast(rest, bg)
        if (ratio < 3 || ratio <= resting) failures.push(`${theme} ${scheme} ${surface}: ${ratio.toFixed(2)} vs resting ${resting.toFixed(2)}`)
      }
    }
  }
  return failures
}

describe('values', () => {
  const byName = new Map(meta.tokens.map((token) => [token.name, token]))
  const propertyFor = (type: string, css: string) => {
    switch (type) {
      case 'shadow': return 'box-shadow'
      case 'duration': return 'transition-duration'
      case 'cubicBezier': return 'transition-timing-function'
      case 'fontFamily': return 'font-family'
      case 'fontWeight': return 'font-weight'
      case 'dimension': return 'width'
      case 'number': return css.endsWith('em') ? 'letter-spacing' : /(ch|%)$/.test(css) ? 'width' : 'line-height'
      default: return undefined
    }
  }

  test('every token is valid for the property it is meant for', () => {
    const element = probe({ theme: 'default', scheme: 'light' })
    const invalid = []
    for (const [name, css] of Object.entries(tokens)) {
      const property = name.startsWith('--opacity-') ? 'opacity' : propertyFor(byName.get(name)!.type, css)
      if (!property) continue
      // A duration token left on the probe would turn the next change into a transition.
      element.removeAttribute('style')
      const fromToken = computed(element, property, `var(${name})`)
      const broken = computed(element, property, 'var(--not-a-token)')
      const literal = css.includes('var(') ? undefined : computed(element, property, css)
      if (literal !== undefined ? fromToken !== literal : fromToken === broken) invalid.push(`${name} as ${property}: ${fromToken}`)
    }
    expect(invalid).toEqual([])
  })

  test('the display size is fluid and never smaller than 30px', () => {
    const element = probe()
    const size = Number.parseFloat(computed(element, 'font-size', 'var(--text-display)'))
    expect(size).toBeGreaterThanOrEqual(30)
    expect(size).toBeLessThanOrEqual(36)
  })
})

describe('themes', () => {
  const radius = (element: HTMLElement) => computed(element, 'width', 'var(--radius-lg)')
  const accent = (element: HTMLElement) => toOklch(colorOf(element, '--color-accent-solid'))

  const edge = (element: HTMLElement) => computed(element, 'box-shadow', 'var(--depth-raised)')
  const grayChroma = (element: HTMLElement) => toOklch(colorOf(element, '--gray-9')).c

  test('each recipe applies to its subtree and keeps the accent', () => {
    expect(THEMES.map((theme) => radius(probe({ theme })))).toEqual(['8px', '8px', '8px', '6px'])
    expect(THEMES.map((theme) => custom(probe({ theme }), '--shadow-strength'))).toEqual(['1', '0.35', '1', '0.8'])
    for (const theme of THEMES) expect(Math.round(accent(probe({ theme, scheme: 'light' })).h!)).toBe(266)
    // Depth draws convex edges; the others leave them transparent.
    expect(edge(probe({ theme: 'depth' }))).not.toBe(edge(probe({ theme: 'default' })))
    expect(edge(probe({ theme: 'flat' }))).toBe(edge(probe({ theme: 'default' })))
    // Mono drops the hue from the neutrals only.
    expect(grayChroma(probe({ theme: 'mono', scheme: 'light' }))).toBeLessThan(0.001)
    expect(grayChroma(probe({ theme: 'default', scheme: 'light' }))).toBeGreaterThan(0.005)
  })

  test('themes nest without leaking into each other', () => {
    const none = edge(probe({ theme: 'default' }))
    const outer = probe({ theme: 'depth', scheme: 'light' }).parentElement!
    const inner = document.createElement('div')
    inner.dataset.theme = 'mono'
    const leaf = document.createElement('div')
    inner.append(leaf)
    outer.append(inner)
    expect(radius(leaf)).toBe('6px')
    expect(edge(leaf)).toBe(none)
    expect(grayChroma(leaf)).toBeLessThan(0.001)
    inner.dataset.theme = 'default'
    expect(radius(leaf)).toBe('8px')
    expect(grayChroma(leaf)).toBeGreaterThan(0.005)
    expect(Math.round(accent(leaf).h!)).toBe(266)
  })

  test('two inputs rebrand the accent ramp and every token built on it', () => {
    const element = probe({ theme: 'default', scheme: 'light', style: '--accent-hue: 300; --accent-chroma: 0.15' })
    const solid = accent(element)
    expect(Math.round(solid.h!)).toBe(300)
    // Wide-gamut displays ask for up to the tier's boost (reference recipe: p3 1.2, rec2020 1.35).
    const boost = matchMedia('(color-gamut: rec2020)').matches ? 1.35 : matchMedia('(color-gamut: p3)').matches ? 1.2 : 1
    expect(solid.c).toBeGreaterThan(0.15 - 0.005)
    expect(solid.c).toBeLessThan(0.15 * boost + 0.005)
    expect(Math.round(toOklch(colorOf(element, '--color-border-focus')).h!)).toBe(300)
  })

  test('tokens built only from static values keep inheriting through a nested theme', () => {
    // Only tokens that depend on theme inputs are re-declared on [data-theme] elements.
    const wrapper = document.createElement('div')
    wrapper.style.setProperty('--flow-space', '40px')
    const themed = document.createElement('div')
    themed.dataset.theme = 'mono'
    const leaf = document.createElement('div')
    themed.append(leaf)
    wrapper.append(themed)
    document.body.append(wrapper)
    expect(custom(leaf, '--flow-space')).toBe('40px')
    expect(custom(probe({ theme: 'depth' }), '--flow-space')).toBe('1rem')
  })

  test('a theme file used alone applies to the page', () => {
    document.adoptedStyleSheets = [sheet(tokensCss), sheet(monoCss)]
    expect(custom(document.documentElement, '--radius-lg')).toBe('0.375rem')
    expect(custom(document.documentElement, '--shadow-strength')).toBe('0.8')
  })

  test('color-scheme switches a subtree between light and dark values', () => {
    const light = toOklch(colorOf(probe({ scheme: 'light' }), '--color-bg-page'))
    const dark = toOklch(colorOf(probe({ scheme: 'dark' }), '--color-bg-page'))
    expect(light.l).toBeGreaterThan(0.95)
    expect(dark.l).toBeLessThan(0.2)
  })
})

describe('variants', () => {
  // Playwright's Firefox updates matchMedia() on emulateMedia() but does not restyle the
  // live document; stylesheets adopted afterwards evaluate their media queries fresh.
  async function emulate(options: MediaOptions) {
    const skipped = await commands.emulateMedia(options)
    document.adoptedStyleSheets = [tokensCss, defaultCss, flatThemeCss, depthCss, monoCss].map(sheet)
    return skipped
  }

  test('prefers-contrast: more darkens secondary text and strengthens borders', async () => {
    const lightness = (name: string) => toOklch(colorOf(probe({ theme: 'default', scheme: 'light' }), name)).l
    const before = { text: lightness('--color-text-secondary'), border: lightness('--color-border-default') }
    await emulate({ contrast: 'more' })
    expect(matchMedia('(prefers-contrast: more)').matches).toBe(true)
    expect(before.text - lightness('--color-text-secondary')).toBeGreaterThanOrEqual(0.145)
    expect(before.border - lightness('--color-border-default')).toBeGreaterThanOrEqual(0.145)
    // The danger solid darkens toward a dark card here; the invalid edge must not.
    expect(invalidEdgeFailures()).toEqual([])
  })

  test('forced colors map system tokens to system colors', async () => {
    await emulate({ forcedColors: 'active' })
    expect(matchMedia('(forced-colors: active)').matches).toBe(true)
    const element = probe({ theme: 'depth' })
    expect({
      page: custom(element, '--color-bg-page'),
      text: custom(element, '--color-text-primary'),
      link: custom(element, '--color-text-link'),
      focus: custom(element, '--color-border-focus'),
      solid: custom(element, '--color-accent-solid'),
      onSolid: custom(element, '--color-text-on-accent'),
      tint: custom(element, '--color-accent-subtle-bg-hover'),
      statusTint: custom(element, '--color-danger-subtle-bg-active'),
      image: custom(element, '--color-border-image'),
      material: custom(element, '--material-overlay'),
      disabled: custom(element, '--opacity-disabled'),
    }).toEqual({
      page: 'Canvas',
      text: 'CanvasText',
      link: 'LinkText',
      focus: 'Highlight',
      solid: 'ButtonFace',
      onSolid: 'ButtonText',
      tint: 'Canvas',
      statusTint: 'Canvas',
      image: 'Canvas',
      material: 'Canvas',
      disabled: '1',
    })
  })

  test('reduced motion flattens entrance scales, stagger and the release bounce, and slows spinners', async () => {
    await emulate({ reducedMotion: 'reduce' })
    const element = probe()
    expect(custom(element, '--enter-scale')).toBe('1')
    expect(custom(element, '--modal-scale')).toBe('1')
    expect(custom(element, '--press-scale')).toBe('0.97')
    expect(custom(element, '--stagger-step')).toBe('0ms')
    expect(custom(element, '--spring-release')).toBe(custom(element, '--spring-default'))
    expect(custom(element, '--spring-bounce')).toBe(custom(element, '--spring-default'))
    expect(custom(element, '--duration-spinner')).toBe('2400ms')
    expect(custom(element, '--duration-hover')).toBe('150ms')
  })

  test('reduced transparency makes materials opaque', async (context) => {
    const skipped = await emulate({ reducedTransparency: true })
    if (skipped.length) context.skip()
    for (const theme of THEMES) {
      const element = probe({ theme, scheme: 'dark' })
      expect(colorOf(element, '--material-glass').alpha ?? 1).toBe(1)
      expect(colorOf(element, '--material-overlay').alpha ?? 1).toBe(1)
      expect(custom(element, '--material-blur')).toBe('0px')
    }
  })

  test('coarse pointers get 16px controls at least as tall as the touch target', async (context) => {
    const skipped = await emulate({ coarsePointer: true })
    if (skipped.length) context.skip()
    expect(matchMedia('(pointer: coarse)').matches).toBe(true)
    expect(computed(probe(), 'font-size', 'var(--text-control)')).toBe('16px')
    expect(['sm', 'md', 'lg'].map((size) => computed(probe(), 'height', `var(--control-height-${size})`))).toEqual(['44px', '44px', '48px'])
  })
})
