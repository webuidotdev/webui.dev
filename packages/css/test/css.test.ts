/// <reference types="vite/client" />
// The built CSS in real engines: the output files and the layer order, the reset (dialogs and
// popovers keep their centering margins, `hidden` hides over every later layer, until-found
// stays findable), tokens resolving through the base, the focus ring, reduced motion, color
// schemes, touch targets, a few components and an axe pass over the kitchen sink.
// Run `node scripts/build.mjs` first: the tests read dist/.
import { afterEach, beforeAll, describe, expect, test } from 'vitest'
import { commands, userEvent } from 'vitest/browser'
import { expectNoA11yViolations } from '@ui/test/axe.ts'
import { nextFrame, render } from '@ui/test/fixture.ts'
import indexCss from '../dist/index.css?raw'
import kitchenSink from './kitchen-sink.html?raw'
import type { MediaOptions } from './commands.ts'

declare module 'vitest/browser' {
  interface BrowserCommands {
    emulateMedia: (options: MediaOptions) => Promise<string[]>
  }
}

const LAYERS = ['ui.reset', 'ui.tokens', 'ui.base', 'ui.layouts', 'ui.components', 'ui.skins', 'ui.utilities', 'ui.mechanics']
const LAYER_ORDER = `@layer ${LAYERS.join(', ')};`
const outputs = import.meta.glob<string>('../dist/**/*.css', { query: '?raw', import: 'default', eager: true })

// A <style> element, not an adopted sheet: @property rules must register document-wide.
let style: HTMLStyleElement | undefined
function loadCss() {
  style?.remove()
  style = document.createElement('style')
  style.textContent = indexCss
  document.head.append(style)
}

/** Emulates media features, then reloads the sheet (Firefox doesn't restyle after emulation). */
async function emulate(options: MediaOptions) {
  const skipped = await commands.emulateMedia(options)
  loadCss()
  await nextFrame()
  return skipped
}

beforeAll(loadCss)

afterEach(async () => {
  document.querySelector('meta[name="color-scheme"][data-test]')?.remove()
  await emulate({})
})

const css = (element: Element, property: string, pseudo?: string) => getComputedStyle(element, pseudo).getPropertyValue(property)

/** The computed value of `value` for `property` on a probe inside `host`. */
function resolve(property: string, value: string, host: Element = document.body) {
  const probe = document.createElement('div')
  probe.style.setProperty(property, value)
  host.append(probe)
  const result = css(probe, property)
  probe.remove()
  return result
}

const token = (name: string, host?: Element) => resolve('color', `var(${name})`, host)

/** Tabs to `element` by keyboard. Safari's Tab skips buttons unless Option is held. */
async function tabTo(element: Element) {
  await userEvent.keyboard('{Tab}')
  if (document.activeElement !== element) await userEvent.keyboard('{Alt>}{Tab}{/Alt}')
  expect(document.activeElement).toBe(element)
}

describe('build output', () => {
  test('ships one file per source, the bundle, the tokens and the default theme', () => {
    const files = Object.keys(outputs).map((path) => path.replace('../dist/', ''))
    for (const file of ['index.css', 'index.min.css', 'reset.css', 'base.css', 'layouts.css', 'utilities.css', 'tokens.css', 'themes/default.css', 'components/button.css', 'components/segmented-control.css']) {
      expect(files).toContain(file)
    }
  })

  test('every file starts with the layer order statement', () => {
    for (const [path, source] of Object.entries(outputs)) {
      expect(source.startsWith(LAYER_ORDER), path).toBe(true)
    }
  })

  test('the bundle holds every layer and resolves every import', () => {
    expect(indexCss).not.toMatch(/@import\b/)
    for (const layer of ['ui.reset', 'ui.tokens', 'ui.base', 'ui.layouts', 'ui.components', 'ui.utilities']) {
      expect(indexCss).toContain(`@layer ${layer} {`)
    }
  })

  test('the layer statement is the first rule the browser sees', () => {
    const first = style!.sheet!.cssRules[0]
    expect(first).toBeInstanceOf(CSSLayerStatementRule)
    expect([...(first as CSSLayerStatementRule).nameList]).toEqual(LAYERS) // explicit: narrowed by the assertion above
  })
})

describe('reset', () => {
  test('margins are zero everywhere except dialogs and popovers', async () => {
    // Each block alone in its wrapper, so the base's flow space (between siblings) stays out.
    const { query } = render(`
      <div>
        <div><h1>Title</h1></div>
        <div><figure><blockquote>Quote</blockquote></figure></div>
        <div><p>Paragraph</p></div>
        <dialog><p>Dialog</p></dialog>
        <div popover>Popover</div>
      </div>
    `)
    for (const selector of ['h1', 'figure', 'blockquote', 'div > p']) {
      expect(css(query(selector), 'margin-top'), selector).toBe('0px')
      expect(css(query(selector), 'margin-bottom'), selector).toBe('0px')
    }
    expect(css(document.body, 'margin-top')).toBe('0px')

    const dialog = query<HTMLDialogElement>('dialog')
    dialog.showModal()
    await nextFrame()
    const left = parseFloat(css(dialog, 'margin-left'))
    const right = parseFloat(css(dialog, 'margin-right'))
    expect(left).toBeGreaterThan(0)
    // Auto margins center the dialog; engines split an odd remainder at layout-unit precision
    // (1/60 px in Gecko, 1/64 px in Blink), so the two sides can differ by a fraction of a pixel.
    expect(Math.abs(left - right)).toBeLessThan(1)
    dialog.close()

    const popover = query('[popover]')
    popover.showPopover()
    await nextFrame()
    expect(parseFloat(css(popover, 'margin-left'))).toBeGreaterThan(0)
    popover.hidePopover()
  })

  test('a modal dialog contains scrolling over its backdrop without locking the root', async () => {
    const { query } = render('<dialog><p>Dialog</p></dialog>')
    const dialog = query<HTMLDialogElement>('dialog')
    dialog.showModal()
    await nextFrame()
    expect(css(dialog, 'overscroll-behavior-y')).toBe('contain')
    expect(css(dialog, 'overflow-y', '::backdrop')).toBe('hidden')
    expect(css(dialog, 'overscroll-behavior-y', '::backdrop')).toBe('contain')
    expect(css(document.documentElement, 'overflow-y')).toBe('visible')
    dialog.close()
  })

  test('boxes size by their border box, pseudo-elements included', () => {
    const { element } = render('<div style="inline-size: 100px; padding: 10px; border: 2px solid"></div>')
    expect(element.getBoundingClientRect().width).toBe(100)
    expect(css(element, 'box-sizing', '::before')).toBe('border-box')
  })

  test('hidden hides over every later layer and inline styles', () => {
    const { element } = render('<div hidden data-layout="stack" style="display: grid">Hidden</div>')
    expect(css(element, 'display')).toBe('none')
  })

  test('hidden="until-found" stays in the page for find-in-page', () => {
    const { element } = render('<div hidden="until-found">Findable</div>')
    if ('onbeforematch' in HTMLElement.prototype) {
      expect(css(element, 'display')).not.toBe('none')
      expect(css(element, 'content-visibility')).toBe('hidden')
    } else {
      expect(css(element, 'display')).toBe('none')
    }
  })

  test('media are blocks that never overflow their container', () => {
    const { element } = render('<img alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" width="4000" height="10">')
    expect(css(element, 'display')).toBe('block')
    expect(css(element, 'max-inline-size')).toBe('100%')
  })

  test('form controls use the page font instead of a system one', () => {
    const { query } = render('<div><button>Save</button><input value="Text"></div>')
    expect(css(query('button'), 'font-family')).toBe(css(document.body, 'font-family'))
    expect(css(query('input'), 'font-family')).toBe(css(document.body, 'font-family'))
  })
})

describe('tokens through the base', () => {
  test('the page takes the page background and the primary text color', () => {
    expect(css(document.documentElement, 'background-color')).toBe(token('--color-bg-page'))
    expect(css(document.body, 'color')).toBe(token('--color-text-primary'))
    expect(css(document.body, 'font-family')).toBe(resolve('font-family', 'var(--font-sans)'))
  })

  test('headings follow the type roles', () => {
    const { query } = render('<div><h1>Display</h1><h2>Title</h2><h3>Heading</h3></div>')
    expect(css(query('h1'), 'font-size')).toBe(resolve('font-size', 'var(--text-display)'))
    expect(css(query('h2'), 'font-size')).toBe(resolve('font-size', 'var(--text-title)'))
    expect(css(query('h3'), 'font-size')).toBe(resolve('font-size', 'var(--text-heading)'))
    expect(css(query('h1'), 'font-weight')).toBe('600')
  })

  test('buttons: a neutral surface by default, variants and tones from the system tokens', () => {
    const { query } = render(`
      <div>
        <button data-button="default">Default</button>
        <button data-variant="solid">Solid</button>
        <button data-variant="solid" data-tone="danger">Delete</button>
        <button data-variant="soft">Soft</button>
      </div>
    `)
    expect(css(query('[data-button]'), 'background-color')).toBe(token('--color-bg-surface'))
    expect(css(query('[data-variant="solid"]:not([data-tone])'), 'background-color')).toBe(token('--color-accent-solid'))
    expect(css(query('[data-tone="danger"]'), 'background-color')).toBe(token('--color-danger-solid'))
    expect(css(query('[data-tone="danger"]'), 'color')).toBe(token('--color-text-on-danger'))
    expect(css(query('[data-variant="soft"]'), 'color')).toBe(token('--color-accent-text'))
  })

  test('a tone applies to the element that carries it, not to its children', () => {
    const { query } = render('<div data-tone="danger"><button data-variant="solid">Save</button></div>')
    expect(css(query('button'), 'background-color')).toBe(token('--color-accent-solid'))
  })

  test('soft buttons deepen through the tint tokens on hover', async () => {
    // The tokens are under test, not the transition: on a busy runner its frames come late.
    const still = new CSSStyleSheet()
    still.replaceSync('button { transition: none !important; }')
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, still]
    try {
      const { query } = render('<div><button data-variant="soft">Soft</button> <button data-variant="soft" data-tone="danger">Delete</button></div>')
      const soft = query('[data-variant="soft"]:not([data-tone])')
      const danger = query('[data-tone="danger"]')
      expect(css(soft, 'background-color')).toBe(token('--color-accent-subtle-bg'))
      await userEvent.hover(soft)
      await expect.poll(() => css(soft, 'background-color'), { timeout: 3000 }).toBe(token('--color-accent-subtle-bg-hover'))
      await userEvent.hover(danger)
      await expect.poll(() => css(danger, 'background-color'), { timeout: 3000 }).toBe(token('--color-danger-subtle-bg-hover'))
      await userEvent.unhover(danger)
    } finally {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => sheet !== still)
    }
  })

  test('disabled controls fade by the disabled opacity token', () => {
    const { query } = render('<div><button disabled>Save</button><input type="checkbox" aria-label="Agree" disabled></div>')
    expect(resolve('opacity', 'var(--opacity-disabled)')).toBe('0.5')
    expect(css(query('button'), 'opacity')).toBe('0.5')
    expect(css(query('input'), 'opacity')).toBe('0.5')
  })

  test('text blocks are spaced by the --flow-space token, which a container can change', () => {
    const { element, queryAll } = render('<div><p>One</p><p>Two</p></div>')
    const [, second] = queryAll('p')
    expect(css(second!, 'margin-top')).toBe(resolve('margin-top', 'var(--space-4)'))
    element.style.setProperty('--flow-space', '40px')
    expect(css(second!, 'margin-top')).toBe('40px')
  })

  test('photos get the image hairline token inside their edge', () => {
    const { element } = render('<img alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" width="40" height="40">')
    expect(css(element, 'outline-color')).toBe(token('--color-border-image'))
    expect(css(element, 'outline-offset')).toBe('-1px')
  })

  test('text fields draw the strong border (3:1) and checked controls the accent', () => {
    const { query } = render('<div><input value="Text"><input type="checkbox" checked><input type="checkbox" role="switch" checked></div>')
    expect(css(query('input:not([type])'), 'border-top-color')).toBe(token('--color-border-strong'))
    expect(css(query('[type="checkbox"]:not([role])'), 'background-color')).toBe(token('--color-accent-solid'))
    expect(css(query('[role="switch"]'), 'background-color')).toBe(token('--color-accent-solid'))
  })

  test('invalid fields and choices take the danger edge token, not the danger fill', () => {
    const { query } = render('<div><input aria-invalid="true" value="x"><input type="checkbox" aria-invalid="true" aria-label="Agree"></div>')
    expect(css(query('input:not([type])'), 'border-top-color')).toBe(token('--color-danger-border-strong'))
    expect(css(query('[type="checkbox"]'), 'border-top-color')).toBe(token('--color-danger-border-strong'))
    expect(token('--color-danger-border-strong')).not.toBe(token('--color-danger-solid'))
  })

  test('choice rows in a fieldset are at least the minimum target tall', () => {
    const { queryAll } = render(`
      <fieldset>
        <legend>Plan</legend>
        <label><input type="radio" name="flow-plan" checked> Free</label>
        <label><input type="radio" name="flow-plan"> Pro</label>
      </fieldset>
    `)
    const minimum = parseFloat(resolve('min-block-size', matchMedia('(pointer: coarse)').matches ? 'var(--target-touch)' : 'var(--target-min)'))
    for (const row of queryAll('label')) expect(row.getBoundingClientRect().height).toBeGreaterThanOrEqual(minimum - 0.5)
  })

  test('a heading group is one block: its children drop the flow space between them', () => {
    const { query } = render('<div><p>Intro</p><hgroup><h2>Title</h2><p>Subtitle</p></hgroup><p>Body</p></div>')
    expect(css(query('hgroup > h2'), 'margin-top')).toBe('0px')
    expect(css(query('hgroup > p'), 'margin-top')).toBe(resolve('margin-top', 'var(--space-1)'))
    expect(css(query('hgroup > p'), 'margin-bottom')).toBe('0px')
    expect(css(query('hgroup'), 'margin-top')).toBe(resolve('margin-top', 'var(--space-7)'))
    expect(css(query('hgroup + p'), 'margin-top')).toBe(resolve('margin-top', 'var(--space-3)'))
  })
})

describe('focus', () => {
  test('keyboard focus draws the focus ring token with an offset', async () => {
    const { element } = render('<button>Focus me</button>')
    await tabTo(element)
    expect(element.matches(':focus-visible')).toBe(true)
    expect(css(element, 'outline-style')).toBe('solid')
    expect(css(element, 'outline-width')).toBe('2px')
    expect(css(element, 'outline-offset')).toBe('2px')
    expect(css(element, 'outline-color')).toBe(token('--color-border-focus'))
  })

  test('a text field ring overlaps its border', async () => {
    const { element } = render('<input aria-label="Name">')
    await tabTo(element)
    expect(css(element, 'outline-style')).toBe('solid')
    expect(css(element, 'outline-offset')).toBe('-1px')
  })
})

describe('agent states', () => {
  // :tool-form-active and :tool-submit-active (WebMCP) exist in few browsers. Inside :where() an
  // unknown pseudo-class empties the selector instead of dropping a whole list of them.
  test('each state keeps a rule of its own in every build', () => {
    for (const file of ['../dist/index.css', '../dist/index.min.css', '../dist/base.css']) {
      expect(outputs[file], file).toMatch(/:where\(form:tool-form-active\)\s*\{/)
      expect(outputs[file], file).toMatch(/:where\(:tool-submit-active\)\s*\{/)
    }
  })

  test('a form nobody is filling in has no ring', () => {
    const { element } = render('<form><button>Send</button></form>')
    expect(css(element, 'outline-style')).toBe('none')
    expect(css(element.querySelector('button')!, 'outline-style')).toBe('none')
  })
})

describe('reduced motion', () => {
  const fixture = () =>
    render(`
      <div>
        <dialog>Dialog</dialog>
        <div popover>Popover</div>
        <input type="checkbox" role="switch" aria-label="Switch">
        <div data-reveal>Reveal</div>
        <span class="spinner" aria-hidden="true"></span>
      </div>
    `)

  test('without a preference, overlays scale in and the switch thumb slides', async () => {
    await emulate({ reducedMotion: 'no-preference' })
    const { query } = fixture()
    expect(css(query('dialog'), 'scale')).toBe(resolve('scale', 'var(--modal-scale)'))
    expect(css(query('dialog'), 'transition-property')).toContain('scale')
    expect(css(query('[popover]'), 'scale')).toBe(resolve('scale', 'var(--enter-scale)'))
    expect(css(query('[role="switch"]'), 'transition-property', '::before')).toContain('translate')
    expect(css(query('.spinner'), 'animation-duration')).toBe('0.8s')
    if (CSS.supports('(animation-timeline: view()) and (animation-range: entry)')) {
      expect(css(query('[data-reveal]'), 'animation-name')).toBe('ui-reveal-up')
    }
  })

  test('under reduce, nothing moves: overlays only crossfade', async () => {
    await emulate({ reducedMotion: 'reduce' })
    expect(matchMedia('(prefers-reduced-motion: reduce)').matches).toBe(true)
    const { query } = fixture()
    for (const selector of ['dialog', '[popover]']) {
      expect(['none', '1']).toContain(css(query(selector), 'scale'))
      expect(css(query(selector), 'transition-property'), selector).not.toContain('scale')
      expect(css(query(selector), 'transition-property'), selector).toContain('opacity')
    }
    expect(css(query('[role="switch"]'), 'transition-property', '::before')).not.toContain('translate')
    expect(css(query('[data-reveal]'), 'animation-name')).toBe('none')
    // Press feedback stays: it confirms the press, it doesn't travel.
    expect(resolve('scale', 'var(--press-scale)')).toBe('0.97')
    // Spinners report status, so they keep turning, three times slower (--duration-spinner).
    expect(css(query('.spinner'), 'animation-duration')).toBe('2.4s')
  })
})

describe('color scheme', () => {
  test('color-scheme on a subtree flips every token inside it', () => {
    const { query } = render(`
      <div>
        <div data-color-scheme="dark"><p>Dark</p><button>Button</button></div>
        <div data-color-scheme="light"><p>Light</p></div>
      </div>
    `)
    const dark = query('[data-color-scheme="dark"]')
    const light = query('[data-color-scheme="light"]')
    expect(css(dark, 'color-scheme')).toBe('dark')
    expect(token('--color-text-primary', dark)).not.toBe(token('--color-text-primary', light))
    expect(css(dark.querySelector('p')!, 'color')).toBe(token('--color-text-primary', dark))
    expect(css(dark, 'background-color')).toBe(token('--color-bg-page', dark))
    expect(css(dark.querySelector('button')!, 'background-color')).toBe(token('--color-bg-surface', dark))
    expect(css(light.querySelector('p')!, 'color')).toBe(token('--color-text-primary', light))
  })

  test('the page follows the system scheme', async () => {
    await emulate({ colorScheme: 'dark' })
    expect(css(document.documentElement, 'color-scheme')).toBe('light dark')
    const { element } = render('<div data-color-scheme="dark"></div>')
    expect(css(document.body, 'color')).toBe(token('--color-text-primary', element))
  })

  test('a color-scheme meta tag pins the page scheme', () => {
    const meta = document.createElement('meta')
    meta.name = 'color-scheme'
    meta.content = 'dark'
    meta.dataset.test = ''
    document.head.append(meta)
    expect(css(document.documentElement, 'color-scheme')).toBe('dark')
    meta.content = 'light'
    expect(css(document.documentElement, 'color-scheme')).toBe('light')
    meta.remove()
    expect(css(document.documentElement, 'color-scheme')).toBe('light dark')
  })
})

describe('input modes', () => {
  test('coarse pointers get 16px inputs and 44px targets', async (context) => {
    const skipped = await emulate({ coarsePointer: true })
    if (skipped.includes('pointer') || !matchMedia('(pointer: coarse)').matches) context.skip()
    const { query } = render(`
      <div>
        <input aria-label="Name"><button>Save</button><button data-size="sm">Small</button>
        <button data-size="sm" data-icon-only aria-label="Add">+</button>
        <nav class="pagination" aria-label="Pages"><ul><li><a href="#page-2">2</a></li></ul></nav>
      </div>
    `)
    expect(css(query('input'), 'font-size')).toBe('16px')
    expect(query('button').getBoundingClientRect().height).toBeGreaterThanOrEqual(44)
    expect(query('[data-size="sm"]').getBoundingClientRect().height).toBeGreaterThanOrEqual(44)
    // The control-height tokens grow on coarse pointers, so sizes built on them follow.
    expect(query('[data-icon-only]').getBoundingClientRect().width).toBeGreaterThanOrEqual(44)
    expect(query('.pagination a').getBoundingClientRect().height).toBeGreaterThanOrEqual(44)
  })

  test('forced colors paint checked states in system colors and keep the focus ring', async (context) => {
    await emulate({ forcedColors: 'active' })
    if (!matchMedia('(forced-colors: active)').matches) context.skip()
    const { query } = render(`
      <div>
        <input aria-label="Name">
        <input type="checkbox" aria-label="Agree" checked>
        <input type="checkbox" role="switch" aria-label="Wi-Fi">
        <progress value="0.5" aria-label="Upload"></progress>
      </div>
    `)
    const checkbox = query('[type="checkbox"]:not([role])')
    if (CSS.supports('forced-color-adjust', 'none')) expect(css(checkbox, 'forced-color-adjust')).toBe('none')
    expect(css(checkbox, 'background-color')).toBe(resolve('color', 'Highlight'))
    expect(css(checkbox, 'color')).toBe(resolve('color', 'HighlightText'))
    expect(css(query('[role="switch"]'), 'border-top-color')).toBe(resolve('color', 'CanvasText'))
    expect(css(query('progress'), 'color')).toBe(resolve('color', 'Highlight'))
    await tabTo(query('input:not([type])'))
    expect(css(query('input:not([type])'), 'outline-style')).toBe('solid')
  })

  test('forced colors keep a cue for disabled, invalid, busy and error states', async (context) => {
    await emulate({ forcedColors: 'active' })
    if (!matchMedia('(forced-colors: active)').matches) context.skip()
    const { query } = render(`
      <div>
        <button data-plain disabled>Save</button>
        <button data-variant="solid" disabled>Publish</button>
        <a data-variant="outline" aria-disabled="true">Unavailable</a>
        <button data-variant="solid" aria-busy="true">Saving</button>
        <div class="field">
          <label for="forced-user">Username</label>
          <input id="forced-user" aria-invalid="true">
          <small data-part="error">That username is taken.</small>
        </div>
      </div>
    `)
    const grayText = resolve('color', 'GrayText')
    // Disabled: GrayText at full opacity, whatever the variant.
    for (const selector of ['[data-plain]', '[data-variant="solid"][disabled]', 'a[aria-disabled="true"]']) {
      expect(css(query(selector), 'color'), selector).toBe(grayText)
      expect(css(query(selector), 'opacity'), selector).toBe('1')
    }
    // Busy: the spinner keeps its gap, so it still reads as turning.
    expect(css(query('[aria-busy="true"]'), 'border-right-color', '::before')).toBe('rgba(0, 0, 0, 0)')
    // Error: the icon is painted in the text color, and an invalid field's focus ring stays Highlight.
    expect(css(query('[data-part="error"]'), 'background-color', '::before')).toBe(resolve('color', 'CanvasText'))
    const field = query<HTMLInputElement>('#forced-user')
    field.focus()
    expect(field.matches(':focus-visible')).toBe(true)
    expect(css(field, 'outline-color')).toBe(resolve('color', 'Highlight'))
    expect(css(field, 'border-top-width')).toBe('2px')
  })
})

describe('components', () => {
  test('a nested layout keeps its own gap instead of inheriting its parent\'s', () => {
    const { element, query } = render(`
      <div data-layout="stack" style="--gap: 40px">
        <div data-layout="stack" data-inner><p>One</p><p>Two</p></div>
        <div data-layout="grid"><p>Cell</p></div>
      </div>
    `)
    expect(css(element, 'row-gap')).toBe('40px')
    expect(css(query('[data-inner]'), 'row-gap')).toBe(resolve('row-gap', 'var(--space-4)'))
    expect(css(query('[data-inner] > p + p'), 'margin-top')).toBe('0px')
    expect(css(query('[data-layout="grid"]'), 'display')).toBe('grid')
  })

  test('the segmented control thumb sits on the checked segment', async (context) => {
    if (!CSS.supports('anchor-name', '--segment')) context.skip()
    const { element, queryAll } = render(`
      <fieldset class="segmented-control" style="inline-size: 20rem">
        <legend>View</legend>
        <label><input type="radio" name="segment-view" checked> List</label>
        <label><input type="radio" name="segment-view"> Grid</label>
      </fieldset>
    `)
    const [first, second] = queryAll('label')
    const thumbLeft = () => parseFloat(css(element, 'left', '::before'))
    await nextFrame()
    expect(Math.abs(thumbLeft() - first!.offsetLeft)).toBeLessThanOrEqual(1)
    await userEvent.click(second!)
    await expect.poll(() => Math.abs(thumbLeft() - second!.offsetLeft), { timeout: 2000 }).toBeLessThanOrEqual(1)
  })

  test('the segmented control thumb is lighter than its track in dark mode too', () => {
    const { query } = render(`
      <div>
        <fieldset class="segmented-control" data-color-scheme="light"><legend>View</legend><label><input type="radio" name="thumb-light" checked> List</label></fieldset>
        <fieldset class="segmented-control" data-color-scheme="dark"><legend>View</legend><label><input type="radio" name="thumb-dark" checked> List</label></fieldset>
      </div>
    `)
    const light = query('[data-color-scheme="light"]')
    const dark = query('[data-color-scheme="dark"]')
    const thumb = (group: Element) => CSS.supports('anchor-name', '--segment') ? css(group, 'background-color', '::before') : css(group.querySelector('label')!, 'background-color')
    expect(thumb(light)).toBe(token('--color-bg-surface', light))
    // Dark: one more translucent light fill on the translucent track, never the darker surface.
    expect(thumb(dark)).toBe(token('--color-bg-active', dark))
    expect(thumb(dark)).not.toBe(token('--color-bg-surface', dark))
  })

  test('every segment reaches the target size, even in the small control', () => {
    const { query } = render('<fieldset class="segmented-control" data-size="sm"><legend>View</legend><label><input type="radio" name="hit" checked> List</label><label><input type="radio" name="hit"> Grid</label></fieldset>')
    const target = parseFloat(resolve('min-block-size', 'var(--control-height-md)'))
    const label = query('label')
    expect(label.getBoundingClientRect().height).toBeLessThan(target)
    expect(parseFloat(css(label, 'height', '::after'))).toBeGreaterThanOrEqual(target - 0.5)
    expect(parseFloat(css(label, 'width', '::after'))).toBeLessThanOrEqual(label.getBoundingClientRect().width + 0.5)
  })

  test('a callout icon takes the first row only, so a short callout gets no empty rows', () => {
    const { element } = render('<aside class="callout" role="note"><svg aria-hidden="true" viewBox="0 0 24 24"></svg><p>Your changes were saved.</p></aside>')
    expect(css(element, 'grid-template-rows').split(' ')).toHaveLength(1)
  })

  test('the customizable select is used on fine pointers where it exists', (context) => {
    if (!CSS.supports('appearance', 'base-select') || !matchMedia('(pointer: fine)').matches) context.skip()
    const { element } = render('<select aria-label="Fruit"><option>Apple</option></select>')
    expect(css(element, 'appearance')).toBe('base-select')
  })
})

describe('accessibility', () => {
  test('the kitchen sink has no serious or critical axe violations', async () => {
    const page = new DOMParser().parseFromString(kitchenSink, 'text/html')
    const { element: container } = render('<div data-sink></div>')
    for (const node of page.body.children) {
      if (node.localName !== 'script') container.append(document.importNode(node, true))
    }
    for (const box of container.querySelectorAll<HTMLInputElement>('[data-indeterminate]')) box.indeterminate = true
    await nextFrame()
    await expectNoA11yViolations(container)
  })
})
