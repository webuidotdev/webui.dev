// Self-tests: the fixture, axe, gesture, media, internals and screenshot helpers behave the same
// on every engine.
import { describe, expect, test } from 'vitest'
import { commands, server } from 'vitest/browser'
import { expectNoA11yViolations } from './axe'
import { fixture, nextFrame, oneEvent, render } from './fixture'
import { drag, longPress, scrollEnd, swipe, wheel } from './gestures'
import { ariaOf, hasState, internalsOf, labelOf, roleOf, statesOf } from './internals'
import { emulateMedia, resetMedia } from './media'
import { screenshot, screenshotPath } from './screenshots'

describe('environment', () => {
  // Tests of hover styles and fine-pointer paths assume a desktop with a mouse, on CI runners too.
  test('the browser reports a fine pointer that hovers', () => {
    expect(matchMedia('(pointer: fine)').matches).toBe(true)
    expect(matchMedia('(hover: hover)').matches).toBe(true)
  })
})

describe('fixture', () => {
  test('parses inertly: scripts do not run', () => {
    const { container } = render('<p>Text</p><script>globalThis.fixtureScriptRan = true</script>')

    expect(container.querySelector('p')?.textContent).toBe('Text')
    expect('fixtureScriptRan' in globalThis).toBe(false)
  })

  test('keeps declarative shadow roots', () => {
    const element = fixture('<div><template shadowrootmode="open"><slot></slot></template><span>Light</span></div>')

    expect(element.shadowRoot).not.toBeNull()
  })

  test('upgrades custom elements when the container connects', () => {
    class Probe extends HTMLElement {
      connected = false
      connectedCallback() {
        this.connected = true
      }
    }
    customElements.define('fixture-probe', Probe)

    const element = fixture<Probe>('<fixture-probe></fixture-probe>')

    expect(element).toBeInstanceOf(Probe)
    expect(element.connected).toBe(true)
  })

  test('removes containers after each test', () => {
    expect(document.querySelectorAll('[data-fixture]')).toHaveLength(0)
  })

  test('query throws a readable error for missing nodes', () => {
    const { query } = render('<p>Text</p>')

    expect(() => query('button')).toThrow('No element matches button in the fixture.')
  })

  test('oneEvent resolves with the next event and times out otherwise', async () => {
    const element = fixture('<button type="button">Go</button>')
    const clicked = oneEvent<MouseEvent>(element, 'click')
    element.click()

    expect((await clicked).type).toBe('click')
    await expect(oneEvent(element, 'never', { timeout: 20 })).rejects.toThrow('No "never" event within 20 ms.')
  })
})

describe('axe', () => {
  test('passes accessible markup', async () => {
    const { container } = render('<button type="button">Save</button>')

    await expectNoA11yViolations(container)
  })

  test('fails with a readable report', async () => {
    const { container } = render('<button type="button"></button><img src="data:,">')

    const error = await expectNoA11yViolations(container).catch((reason: unknown) => reason)

    expect(error).toBeInstanceOf(Error)
    const { message } = error as Error
    expect(message).toContain('button-name (critical)')
    expect(message).toContain('image-alt (critical)')
    expect(message).toMatch(/https:\/\/dequeuniversity\.com\/rules\/axe\//)
    expect(message).toContain('<button type="button"></button>')
  })
})

describe('gestures', () => {
  const box = 'display: block; inline-size: 240px; block-size: 240px; touch-action: none'

  test('drag sends trusted mouse pointer events along the path', async () => {
    const element = fixture(`<div style="${box}"></div>`)
    const events: PointerEvent[] = []
    for (const type of ['pointerdown', 'pointermove', 'pointerup']) {
      element.addEventListener(type, (event) => events.push(event as PointerEvent))
    }

    await drag(element, { dx: 60, dy: 30, steps: 6 })

    const down = events.find((event) => event.type === 'pointerdown')
    const up = events.findLast((event) => event.type === 'pointerup')
    expect(down?.isTrusted).toBe(true)
    expect(down?.pointerType).toBe('mouse')
    expect(Math.abs((up?.clientX ?? 0) - (down?.clientX ?? 0) - 60)).toBeLessThanOrEqual(1)
    expect(Math.abs((up?.clientY ?? 0) - (down?.clientY ?? 0) - 30)).toBeLessThanOrEqual(1)
    expect(events.filter((event) => event.type === 'pointermove').length).toBeGreaterThanOrEqual(6)
  })

  test('drag spreads moves over the duration', async () => {
    const element = fixture(`<div style="${box}"></div>`)
    let start = 0
    let end = 0
    element.addEventListener('pointerdown', (event) => (start = event.timeStamp))
    element.addEventListener('pointerup', (event) => (end = event.timeStamp))

    await drag(element, { dy: 40, steps: 4, duration: 200 })

    expect(end - start).toBeGreaterThanOrEqual(150)
  })

  test('swipe uses touch on Chromium and scrolls natively', async () => {
    const element = fixture(`
      <div style="display: flex; overflow-x: auto; inline-size: 300px; scroll-snap-type: x mandatory">
        <div style="flex: 0 0 300px; block-size: 100px; scroll-snap-align: start">One</div>
        <div style="flex: 0 0 300px; block-size: 100px; scroll-snap-align: start">Two</div>
      </div>
    `)
    const pointers = new Set<string>()
    element.addEventListener('pointerdown', (event) => pointers.add(event.pointerType))

    const settled = scrollEnd(element, { timeout: 2000 })
    const input = await swipe(element, { dx: -220, steps: 12, duration: 150 })

    expect(input).toBe(server.browser === 'chromium' ? 'touch' : 'mouse')
    if (input === 'touch') {
      await settled
      await expect.poll(() => element.scrollLeft).toBe(300)
      expect(pointers).toContain('touch')
    }
  })

  test('wheel scrolls the scroller under the pointer', async () => {
    const element = fixture('<div style="overflow: auto; block-size: 100px"><div style="block-size: 1000px"></div></div>')

    await wheel(element, { dy: 300, steps: 3 })

    await expect.poll(() => element.scrollTop).toBeGreaterThan(0)
  })

  test('longPress holds the pointer down', async () => {
    const element = fixture('<button type="button">Hold</button>')
    let down = 0
    let up = 0
    element.addEventListener('pointerdown', (event) => (down = event.timeStamp))
    element.addEventListener('pointerup', (event) => (up = event.timeStamp))

    const input = await longPress(element, { duration: 400 })

    expect(input).toBe('mouse')
    expect(up - down).toBeGreaterThanOrEqual(350)
  })

  test('longPress with touch uses touch input on Chromium', async () => {
    const element = fixture('<button type="button">Hold</button>')
    const pointers = new Set<string>()
    element.addEventListener('pointerdown', (event) => pointers.add(event.pointerType))

    const input = await longPress(element, { duration: 200, pointer: 'touch' })
    await nextFrame()

    expect(input).toBe(server.browser === 'chromium' ? 'touch' : 'mouse')
    expect(pointers).toContain(input)
  })
})

describe('media', () => {
  const matches = (query: string) => matchMedia(query).matches

  test('emulates reduced motion for matchMedia and CSS, with change events', async () => {
    const query = matchMedia('(prefers-reduced-motion: reduce)')
    const changes: boolean[] = []
    query.addEventListener('change', (event) => changes.push(event.matches))
    const element = fixture('<div class="probe">Probe</div>')
    const sheet = new CSSStyleSheet()
    sheet.replaceSync('@media (prefers-reduced-motion: reduce) { .probe { order: 7 } }')
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]

    await emulateMedia({ reducedMotion: 'reduce' })

    // The change event comes with the next rendering update. Reading `matches` first would make
    // Chromium take in the new value there and then, and skip the event.
    await expect.poll(() => changes).toEqual([true])
    expect(query.matches).toBe(true)
    expect(getComputedStyle(element).order).toBe('7')

    await emulateMedia({ reducedMotion: 'no-preference' })
    expect(matches('(prefers-reduced-motion: no-preference)')).toBe(true)
    expect(getComputedStyle(element).order).toBe('0')
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((item) => item !== sheet)
  })

  test('emulates the color scheme', async () => {
    await emulateMedia({ colorScheme: 'dark' })
    expect(matches('(prefers-color-scheme: dark)')).toBe(true)

    await emulateMedia({ colorScheme: 'light' })
    expect(matches('(prefers-color-scheme: light)')).toBe(true)
  })

  test('emulates forced colors and contrast', async () => {
    await emulateMedia({ forcedColors: 'active', contrast: 'more' })

    expect(matches('(forced-colors: active)')).toBe(true)
    expect(matches('(prefers-contrast: more)')).toBe(true)

    // Keys left out keep their value; null turns one off.
    await emulateMedia({ forcedColors: null })
    expect(matches('(forced-colors: active)')).toBe(false)
    expect(matches('(prefers-contrast: more)')).toBe(true)
  })

  test('resets after each test, and on demand', async () => {
    // The previous test left contrast on and a light scheme: both reset, to a desktop's defaults.
    expect(matches('(prefers-contrast: more)')).toBe(false)
    expect(matches('(prefers-reduced-motion: no-preference)')).toBe(true)
    expect(matches('(forced-colors: none)')).toBe(true)
    await emulateMedia({ media: 'print' })
    expect(matches('print')).toBe(true)
    await resetMedia()
    expect(matches('screen')).toBe(true)
  })

  test('rejects unknown features and values', async () => {
    await expect(commands.emulateMedia({ reducedMotion: 'less' } as never)).rejects.toThrow('reducedMotion can\'t be "less"')
    await expect(commands.emulateMedia({ motion: 'reduce' } as never)).rejects.toThrow('unknown media feature "motion"')
  })
})

describe('internals', () => {
  class Semantic extends HTMLElement {
    readonly internals = this.attachInternals()
    constructor() {
      super()
      this.internals.role = 'region'
      this.internals.ariaLabel = 'Notifications'
      this.internals.ariaRoleDescription = 'stack'
      this.internals.states.add('empty')
    }
  }
  customElements.define('internals-probe', Semantic)

  test('reads the role, label, ARIA defaults and states', () => {
    const element = fixture<Semantic>('<internals-probe></internals-probe>')

    expect(internalsOf(element)).toBe(element.internals)
    expect(roleOf(element)).toBe('region')
    expect(labelOf(element)).toBe('Notifications')
    expect(ariaOf(element)).toEqual({ role: 'region', ariaLabel: 'Notifications', ariaRoleDescription: 'stack' })
    expect(statesOf(element)).toEqual(['empty'])
    expect(hasState(element, 'empty')).toBe(true)
  })

  test('follows changes', () => {
    const element = fixture<Semantic>('<internals-probe></internals-probe>')

    element.internals.states.delete('empty')
    element.internals.states.add('open')
    element.internals.states.add('dragging')
    element.internals.ariaLabel = null

    expect(statesOf(element)).toEqual(['dragging', 'open'])
    expect(element.matches(':state(open)')).toBe(true)
    expect(labelOf(element)).toBeNull()
    expect(ariaOf(element)).not.toHaveProperty('ariaLabel')
  })

  test('throws a readable error for elements without internals', () => {
    const element = fixture('<p>Plain</p>')

    expect(() => roleOf(element)).toThrow('No ElementInternals recorded for <p>')
  })
})

describe('screenshots', () => {
  test('saves to the ignored QA folder, per test file and engine', async () => {
    const element = fixture('<div style="inline-size: 80px; block-size: 40px; background: rebeccapurple"></div>')

    const expected = await screenshotPath('probe')
    const path = await screenshot('probe', { element })

    expect(path).toBe(expected)
    expect(path.replaceAll('\\', '/')).toMatch(new RegExp(`/tooling/visual/qa/tooling/test/helpers\\.test\\.ts/probe-${server.browser}\\.png$`))
    await expect(screenshotPath('../escape')).rejects.toThrow('isn\'t a plain file name')
  })
})
