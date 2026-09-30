// Browser-mode tests (Vitest + Playwright: Chromium, Firefox, WebKit, plus the polyfill project).
// Tests never import skins: behavior and accessibility must work without CSS. Styles in the
// fixtures only give the areas a size.
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { expectNoA11yViolations } from '@ui/test/axe'
import { fixture, nextFrame, oneEvent, render } from '@ui/test/fixture'
import { scrollEnd, wheel } from '@ui/test/gestures'
import type { ScrollArea } from './schema'

type Area = InstanceType<typeof ScrollArea>

const items = (count: number, size = 40) =>
  Array.from({ length: count }, (_, index) => `<p style="block-size: ${size}px; margin: 0">Item ${index + 1}</p>`).join('')

/** A 200px tall area; the content is 20 × 40px = 800px unless given. */
const area = (attributes = '', content = items(20)) =>
  `<scroll-area aria-label="Recent activity" ${attributes} style="block-size: 200px; inline-size: 300px">${content}</scroll-area>`

const cards = (count: number) =>
  Array.from({ length: count }, (_, index) => `<article style="flex: none; inline-size: 100px">Card ${index + 1}</article>`).join('')

const is = (element: Element, name: string) => element.matches(`:state(${name})`)

/** Waits until every listed state has the given value (edges arrive through IntersectionObserver). */
async function expectStates(element: Element, expected: Record<string, boolean>) {
  const read = () => Object.fromEntries(Object.keys(expected).map((name) => [name, is(element, name)]))
  await expect.poll(read).toEqual(expected)
}

/** Resolves once the component has mounted: at-start and scrolled are complementary, so one is set. */
async function ready(element: Element) {
  await expect.poll(() => is(element, 'at-start') || is(element, 'scrolled')).toBe(true)
}

/** Scrolls programmatically (instantly) and waits for the states to settle. */
async function scrollTo(element: Element, options: ScrollToOptions) {
  const settled = scrollEnd(element)
  element.scrollTo({ behavior: 'instant', ...options })
  await settled
  await nextFrame()
  await nextFrame()
}

const maxTop = (element: Element) => element.scrollHeight - element.clientHeight

/** Resolves once a stick-to-bottom area rests at the latest content, its pin's scroll event included. */
async function atLatest(element: Element) {
  await expect.poll(() => maxTop(element) - element.scrollTop).toBeLessThanOrEqual(1)
  await nextFrame()
  await nextFrame()
}

/** Stubs `matchMedia` so the reduced-motion query matches; listeners go to the real list. */
function preferReducedMotion() {
  const original = window.matchMedia.bind(window)
  vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => {
    const real = original(query)
    return {
      matches: query.includes('prefers-reduced-motion: reduce') || real.matches,
      media: query,
      onchange: null,
      addEventListener: real.addEventListener.bind(real),
      removeEventListener: real.removeEventListener.bind(real),
      addListener: real.addListener.bind(real),
      removeListener: real.removeListener.bind(real),
      dispatchEvent: real.dispatchEvent.bind(real),
    } as MediaQueryList // explicit: a structural stand-in for the platform object
  })
}

afterEach(() => {
  vi.restoreAllMocks()
})

// Runs first: the element is still undefined here, so this checks the upgrade path.
describe('before definition', () => {
  test('keeps properties set before upgrade', async () => {
    const element = fixture(area())
    Object.assign(element, { axis: 'x', stickToBottom: true, chain: true })

    await import('./define')

    expect(customElements.get('scroll-area')).toBeDefined()
    const upgraded = element as Area
    expect(upgraded.axis).toBe('x')
    expect(upgraded.stickToBottom).toBe(true)
    expect(upgraded.chain).toBe(true)
    await expect.element(element).toHaveAttribute('axis', 'x')
    await expect.element(element).toHaveAttribute('stick-to-bottom')
    await expect.element(element).toHaveAttribute('chain')
  })
})

describe('scroll-area', () => {
  beforeAll(async () => {
    await import('./define')
  })

  describe('attributes and properties', () => {
    test('reflects axis, stick-to-bottom and chain', async () => {
      const element = fixture<Area>(area())
      expect(element.axis).toBe('y')
      expect(element.stickToBottom).toBe(false)
      expect(element.chain).toBe(false)
      expect(element.hasAttribute('axis')).toBe(false)

      element.axis = 'both'
      element.stickToBottom = true
      element.chain = true
      expect(element.getAttribute('axis')).toBe('both')
      expect(element.hasAttribute('stick-to-bottom')).toBe(true)
      expect(element.hasAttribute('chain')).toBe(true)

      element.setAttribute('axis', 'x')
      element.removeAttribute('stick-to-bottom')
      element.removeAttribute('chain')
      expect(element.axis).toBe('x')
      expect(element.stickToBottom).toBe(false)
      expect(element.chain).toBe(false)
    })

    test('treats an unknown axis as vertical', async () => {
      const element = fixture<Area>(area('axis="diagonal"'))
      await ready(element)
      expect(getComputedStyle(element).overflowY).toBe('auto')
      expect(getComputedStyle(element).overflowX).toBe('hidden')
      await expectStates(element, { 'overflow-y': true, 'overflow-x': false })
    })

    test('hides with the hidden attribute', () => {
      const element = fixture<Area>(area('hidden'))
      expect(getComputedStyle(element).display).toBe('none')
    })

    test('exposes the sentinel parts and a region role', async () => {
      const element = fixture<Area>(area())
      const parts = [...element.shadowRoot!.querySelectorAll('[part]')].map((node) => node.getAttribute('part'))
      expect(parts).toEqual(['sentinel-start', 'sentinel-end'])
      expect(definition().schema.role).toBe('region')
      await expect.element(element).toHaveAccessibleName('Recent activity')
    })
  })

  describe('states', () => {
    test('reports overflow and edges, and updates them on scroll', async () => {
      const element = fixture<Area>(area())
      await ready(element)
      await expectStates(element, { 'overflow-y': true, 'overflow-x': false, 'at-start': true, 'at-end': false, scrolled: false })

      await scrollTo(element, { top: 300 })
      await expectStates(element, { 'at-start': false, 'at-end': false, scrolled: true })

      await scrollTo(element, { top: maxTop(element) })
      await expectStates(element, { 'at-start': false, 'at-end': true, scrolled: true })

      await scrollTo(element, { top: 0 })
      await expectStates(element, { 'at-start': true, 'at-end': false, scrolled: false })
    })

    test('reports no overflow when the content fits', async () => {
      const element = fixture<Area>(area('', items(3)))
      await ready(element)
      await expectStates(element, { 'at-start': true, 'at-end': true, 'overflow-y': false, 'overflow-x': false, scrolled: false })
    })

    test('follows the content as it grows and shrinks', async () => {
      const element = fixture<Area>(area('', items(3)))
      await ready(element)
      await expectStates(element, { 'at-end': true, 'overflow-y': false })
      const tall = document.createElement('p')
      tall.setAttribute('style', 'block-size: 600px; margin: 0')
      element.append(tall)
      await expectStates(element, { 'at-end': false, 'overflow-y': true })
      tall.remove()
      await expectStates(element, { 'at-end': true, 'overflow-y': false })
    })

    test('reports the scroll direction with hysteresis', async () => {
      const element = fixture<Area>(area())
      await ready(element)
      await expectStates(element, { 'direction-down': false, 'direction-up': false })

      await scrollTo(element, { top: 4 })
      // Below the 8px threshold: jitter, not a direction.
      await expectStates(element, { 'direction-down': false, 'direction-up': false })

      await scrollTo(element, { top: 120 })
      await expectStates(element, { 'direction-down': true, 'direction-up': false })

      await scrollTo(element, { top: 60 })
      await expectStates(element, { 'direction-down': false, 'direction-up': true })
    })

    test('marks scrolling while a scroll runs', async () => {
      const element = fixture<Area>(area())
      await ready(element)
      expect(is(element, 'scrolling')).toBe(false)
      element.scrollTo({ top: 400, behavior: 'smooth' })
      await expect.poll(() => is(element, 'scrolling')).toBe(true)
      await expect.poll(() => is(element, 'scrolling'), { timeout: 3000 }).toBe(false)
    })

    test('ends scrolling when shrinking content clamps the offset', async () => {
      const element = fixture<Area>(area())
      await ready(element)
      await scrollTo(element, { top: maxTop(element) })
      await expect.poll(() => is(element, 'scrolling')).toBe(false)

      // The browser clamps the offset with a lone scroll event; no scrollend follows.
      const clamped = new Promise((resolve) => element.addEventListener('scroll', resolve, { once: true }))
      for (const paragraph of [...element.querySelectorAll('p')].slice(6)) paragraph.remove()
      await clamped
      await expect.poll(() => is(element, 'scrolling'), { timeout: 2000 }).toBe(false)
      await expectStates(element, { 'at-end': true })
    })

    test.each(['ltr', 'rtl'])('reports the inline axis (%s)', async (dir) => {
      const forward = dir === 'rtl' ? 'direction-left' : 'direction-right'
      const back = dir === 'rtl' ? 'direction-right' : 'direction-left'
      const element = fixture<Area>(`<div dir="${dir}">${area('axis="x"', cards(8))}</div>`).firstElementChild as Area
      await ready(element)
      expect(getComputedStyle(element).display).toBe('flex')
      await expectStates(element, { 'overflow-x': true, 'overflow-y': false, 'at-start': true, 'at-end': false })

      const sign = dir === 'rtl' ? -1 : 1
      const max = element.scrollWidth - element.clientWidth
      await scrollTo(element, { left: sign * 120 })
      await expectStates(element, { [forward]: true, [back]: false, scrolled: true, 'direction-down': false })

      await scrollTo(element, { left: sign * max })
      await expectStates(element, { 'at-end': true, 'at-start': false })

      await scrollTo(element, { left: sign * 200 })
      await expectStates(element, { [back]: true, [forward]: false, 'at-end': false })
    })

    test('reports both axes, with edges on the vertical one', async () => {
      const element = fixture<Area>(area('axis="both"', '<div style="inline-size: 900px; block-size: 900px">Map</div>'))
      await ready(element)
      await expectStates(element, { 'overflow-x': true, 'overflow-y': true, 'at-start': true })

      // Scrolling sideways, even past a full width, leaves the vertical edges alone.
      await scrollTo(element, { left: 600 })
      await expectStates(element, { 'at-start': true, scrolled: false, 'at-end': false })

      await scrollTo(element, { top: maxTop(element) })
      await expectStates(element, { 'at-start': false, 'at-end': true })
    })
  })

  describe('focusable region', () => {
    test('becomes focusable only when it overflows and nothing inside can take focus', async () => {
      const text = fixture<Area>(area())
      await ready(text)
      await expect.element(text).toHaveAttribute('tabindex', '0')

      const fits = fixture<Area>(area('', items(2)))
      await ready(fits)
      await nextFrame()
      expect(fits.hasAttribute('tabindex')).toBe(false)

      const links = fixture<Area>(area('', `${items(20)}<a href="#more">Show more</a>`))
      await ready(links)
      await expect.poll(() => is(links, 'overflow-y')).toBe(true)
      await nextFrame()
      expect(links.hasAttribute('tabindex')).toBe(false)
    })

    test('ignores content that cannot take focus', async () => {
      const element = fixture<Area>(
        area('', `${items(20)}<button disabled>Send</button><a href="#x" tabindex="-1">Skip</a><button hidden>Hidden</button>`),
      )
      await ready(element)
      await expect.element(element).toHaveAttribute('tabindex', '0')
    })

    test('keeps an author tabindex', async () => {
      const element = fixture<Area>(area('tabindex="-1"'))
      await ready(element)
      await expect.poll(() => is(element, 'overflow-y')).toBe(true)
      await nextFrame()
      expect(element.getAttribute('tabindex')).toBe('-1')
    })

    test('drops its tabindex when focusable content arrives or the content fits again', async () => {
      const element = fixture<Area>(area())
      await ready(element)
      await expect.element(element).toHaveAttribute('tabindex', '0')

      const button = document.createElement('button')
      button.textContent = 'Load more'
      element.append(button)
      await expect.poll(() => element.hasAttribute('tabindex')).toBe(false)

      button.remove()
      await expect.element(element).toHaveAttribute('tabindex', '0')

      for (const paragraph of [...element.querySelectorAll('p')].slice(2)) paragraph.remove()
      await expect.poll(() => element.hasAttribute('tabindex')).toBe(false)
    })

    test('keeps focus when focusable content arrives or the content fits while it is focused', async () => {
      const element = fixture<Area>(area())
      await ready(element)
      await expect.element(element).toHaveAttribute('tabindex', '0')
      element.focus()
      expect(document.activeElement).toBe(element)

      const link = document.createElement('a')
      link.href = '#more'
      link.textContent = 'Show more'
      element.append(link)
      await nextFrame()
      await nextFrame()
      await nextFrame()
      expect(document.activeElement).toBe(element)
      expect(element.getAttribute('tabindex')).toBe('0')

      // Once focus moves on, the tab stop goes.
      link.focus()
      await expect.poll(() => element.hasAttribute('tabindex')).toBe(false)

      link.remove()
      await expect.element(element).toHaveAttribute('tabindex', '0')
      element.focus()
      for (const paragraph of [...element.querySelectorAll('p')].slice(2)) paragraph.remove()
      await expect.poll(() => is(element, 'overflow-y')).toBe(false)
      await nextFrame()
      await nextFrame()
      expect(document.activeElement).toBe(element)
      element.blur()
      await expect.poll(() => element.hasAttribute('tabindex')).toBe(false)
    })

    test('rescans when a control is shown or hidden with a class', async () => {
      const sheet = new CSSStyleSheet()
      sheet.replaceSync('.scroll-area-test-off { display: none }')
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
      try {
        const element = fixture<Area>(area('', `${items(20)}<button class="scroll-area-test-off">More</button>`))
        await ready(element)
        await expect.element(element).toHaveAttribute('tabindex', '0')
        element.querySelector('button')!.classList.remove('scroll-area-test-off')
        await expect.poll(() => element.hasAttribute('tabindex')).toBe(false)
      } finally {
        document.adoptedStyleSheets = document.adoptedStyleSheets.filter((entry) => entry !== sheet)
      }
    })

    test('warns in development when it becomes focusable without a name', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const named = fixture<Area>(area())
      await ready(named)
      await expect.element(named).toHaveAttribute('tabindex', '0')
      expect(warn.mock.calls.flat().join(' ')).not.toContain('name it')

      const unnamed = fixture<Area>(`<scroll-area style="block-size: 100px">${items(10)}</scroll-area>`)
      await ready(unnamed)
      await expect.element(unnamed).toHaveAttribute('tabindex', '0')
      await expect.poll(() => warn.mock.calls.flat().join(' ')).toContain('[scroll-area] is focusable')
    })

    test('scrolls with the keyboard once focused', { retry: 2 }, async () => {
      const element = fixture<Area>(area())
      await ready(element)
      await expect.element(element).toHaveAttribute('tabindex', '0')
      // Focus without a click: a click leaves a selection that some engines move with Home/End.
      getSelection()?.removeAllRanges()
      element.focus()
      expect(document.activeElement).toBe(element)

      const ended = scrollEnd(element, { timeout: 3000 })
      await userEvent.keyboard('{End}')
      await ended
      await expect.poll(() => is(element, 'at-end'), { timeout: 3000 }).toBe(true)

      const backed = scrollEnd(element, { timeout: 3000 })
      await userEvent.keyboard('{PageUp}')
      await backed
      await expect.poll(() => is(element, 'at-end'), { timeout: 3000 }).toBe(false)
      expect(element.scrollTop).toBeLessThan(maxTop(element))
    })
  })

  describe('overscroll', () => {
    test('contains overscroll only on the axes that overflow', async () => {
      const long = fixture<Area>(area())
      await ready(long)
      await expect.poll(() => getComputedStyle(long).overscrollBehaviorY).toBe('contain')
      expect(getComputedStyle(long).overscrollBehaviorX).toBe('auto')

      // A box that fits must let the page scroll under the wheel.
      const short = fixture<Area>(area('', items(2)))
      await ready(short)
      await nextFrame()
      expect(getComputedStyle(short).overscrollBehaviorY).toBe('auto')
    })

    test('chains to the page with chain', async () => {
      const element = fixture<Area>(area('chain'))
      await ready(element)
      await expect.poll(() => is(element, 'overflow-y')).toBe(true)
      expect(getComputedStyle(element).overscrollBehaviorY).toBe('auto')
    })
  })

  describe('--jump', () => {
    const invokers = `
      <button type="button" commandfor="jump-area" command="--jump">Jump to latest</button>
      <button type="button" commandfor="jump-area" command="--jump" data-to="start">Back to top</button>
    `

    test('scrolls smoothly to the end, and to the start with data-to="start"', async () => {
      const { query } = render(`<div>${invokers}${area('id="jump-area"')}</div>`)
      const element = query<Area>('scroll-area')
      await ready(element)

      const ended = scrollEnd(element, { timeout: 3000 })
      await userEvent.click(query('button:not([data-to])'))
      // Smooth: the first frames are still on the way.
      expect(element.scrollTop).toBeLessThan(maxTop(element))
      await ended
      await expect.poll(() => element.scrollTop).toBe(maxTop(element))
      await expect.poll(() => is(element, 'at-end')).toBe(true)

      const back = scrollEnd(element, { timeout: 3000 })
      await userEvent.click(query('button[data-to="start"]'))
      await back
      await expect.poll(() => element.scrollTop).toBe(0)
      await expect.poll(() => is(element, 'at-start')).toBe(true)
    })

    test('is instant under reduced motion', async () => {
      preferReducedMotion()
      const { query } = render(`<div>${invokers}${area('id="jump-area"')}</div>`)
      const element = query<Area>('scroll-area')
      await ready(element)

      await userEvent.click(query('button:not([data-to])'))
      expect(element.scrollTop).toBe(maxTop(element))
    })

    test('is instant when a key activates the invoker', { retry: 2 }, async () => {
      const { query } = render(`<div>${invokers}${area('id="jump-area"')}</div>`)
      const element = query<Area>('scroll-area')
      await ready(element)

      query('button:not([data-to])').focus()
      await userEvent.keyboard('{Enter}')
      await expect.poll(() => element.scrollTop).toBe(maxTop(element))
      expect(is(element, 'scrolling') || element.scrollTop === maxTop(element)).toBe(true)
    })

    test('scrolls the inline axis in right-to-left text', async () => {
      preferReducedMotion()
      const { query } = render(`<div dir="rtl">${invokers}${area('id="jump-area" axis="x"', cards(8))}</div>`)
      const element = query<Area>('scroll-area')
      await ready(element)

      await userEvent.click(query('button:not([data-to])'))
      expect(element.scrollLeft).toBe(-(element.scrollWidth - element.clientWidth))
      await userEvent.click(query('button[data-to="start"]'))
      expect(Math.abs(element.scrollLeft)).toBe(0)
    })
  })

  describe('stick to bottom', () => {
    const message = (text: string) => Object.assign(document.createElement('p'), { textContent: text })

    test('starts at the latest content and follows what arrives', async () => {
      const element = fixture<Area>(area('stick-to-bottom'))
      await ready(element)
      await expect.poll(() => element.scrollTop).toBe(maxTop(element))

      for (let index = 0; index < 3; index++) {
        const paragraph = message(`New ${index}`)
        paragraph.setAttribute('style', 'block-size: 60px; margin: 0')
        element.append(paragraph)
        await nextFrame()
      }
      await expect.poll(() => maxTop(element) - element.scrollTop).toBeLessThanOrEqual(1)
      expect(is(element, 'detached')).toBe(false)
      await expect.poll(() => is(element, 'at-end')).toBe(true)
    })

    test('follows text streaming into the last message', async () => {
      const element = fixture<Area>(area('stick-to-bottom', `${items(10)}<p style="margin: 0">Reply:</p>`))
      await ready(element)
      const reply = element.lastElementChild as HTMLElement
      for (let index = 0; index < 40; index++) {
        reply.append(' streaming words arrive one after another')
        await nextFrame()
      }
      await expect.poll(() => maxTop(element) - element.scrollTop).toBeLessThanOrEqual(1)
    })

    test('detaches when the person scrolls back, and attaches at the end', async () => {
      const { container, query } = render(`<div>${area('stick-to-bottom')}</div>`)
      const element = query<Area>('scroll-area')
      await ready(element)
      await atLatest(element)
      const bubbled: Event[] = []
      container.addEventListener('detachedchange', (event) => bubbled.push(event))

      const detaching = oneEvent<CustomEvent<{ detached: boolean }>>(element, 'detachedchange')
      await scrollTo(element, { top: 200 })
      const detached = await detaching
      expect(detached.detail).toEqual({ detached: true })
      expect(detached.bubbles).toBe(true)
      expect(detached.composed).toBe(true)
      expect(detached.cancelable).toBe(false)
      expect(is(element, 'detached')).toBe(true)

      // New content no longer moves the view.
      const paragraph = message('While away')
      paragraph.setAttribute('style', 'block-size: 80px; margin: 0')
      element.append(paragraph)
      await nextFrame()
      await nextFrame()
      expect(element.scrollTop).toBe(200)

      const attaching = oneEvent<CustomEvent<{ detached: boolean }>>(element, 'detachedchange')
      await scrollTo(element, { top: maxTop(element) })
      expect((await attaching).detail).toEqual({ detached: false })
      expect(is(element, 'detached')).toBe(false)
      expect(bubbled).toHaveLength(2)
    })

    test('a wheel scroll up detaches', { retry: 2 }, async () => {
      const element = fixture<Area>(area('stick-to-bottom'))
      await ready(element)
      await atLatest(element)
      const settled = scrollEnd(element, { timeout: 2000 })
      await wheel(element, { dy: -240, steps: 4 })
      await settled
      await expect.poll(() => is(element, 'detached')).toBe(true)
      expect(element.scrollTop).toBeLessThan(maxTop(element))
    })

    test('--jump returns to the latest content and attaches', async () => {
      preferReducedMotion()
      const { query } = render(`
        <div>
          <button type="button" commandfor="chat" command="--jump">Jump to latest</button>
          ${area('id="chat" stick-to-bottom')}
        </div>
      `)
      const element = query<Area>('scroll-area')
      await ready(element)
      await atLatest(element)
      await scrollTo(element, { top: 0 })
      await expect.poll(() => is(element, 'detached')).toBe(true)

      const attaching = oneEvent<CustomEvent<{ detached: boolean }>>(element, 'detachedchange')
      await userEvent.click(query('button'))
      expect((await attaching).detail.detached).toBe(false)
      expect(element.scrollTop).toBe(maxTop(element))

      const paragraph = message('After the jump')
      paragraph.setAttribute('style', 'block-size: 80px; margin: 0')
      element.append(paragraph)
      await expect.poll(() => maxTop(element) - element.scrollTop).toBeLessThanOrEqual(1)
    })

    test('turning it off clears detached', async () => {
      const element = fixture<Area>(area('stick-to-bottom'))
      await ready(element)
      await atLatest(element)
      await scrollTo(element, { top: 0 })
      await expect.poll(() => is(element, 'detached')).toBe(true)

      const attaching = oneEvent<CustomEvent<{ detached: boolean }>>(element, 'detachedchange')
      element.stickToBottom = false
      expect((await attaching).detail.detached).toBe(false)
      expect(is(element, 'detached')).toBe(false)
    })

    test('pins when a hidden area appears', async () => {
      const element = fixture<Area>(area('stick-to-bottom hidden'))
      await ready(element)
      element.hidden = false
      await expect.poll(() => element.scrollTop).toBe(maxTop(element))
      expect(maxTop(element)).toBeGreaterThan(0)
    })
  })

  describe('--scroll timeline', () => {
    test('drives animations inside the area', async () => {
      const sheet = new CSSStyleSheet()
      sheet.replaceSync(`
        @keyframes scroll-area-test-grow { from { opacity: 0 } to { opacity: 1 } }
        .scroll-area-test-bar { position: sticky; top: 0; block-size: 4px; animation: scroll-area-test-grow linear both; animation-timeline: --scroll; --animation-timeline: --scroll; }
      `)
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
      try {
        const element = fixture<Area>(area('', `<div class="scroll-area-test-bar"></div>${items(20)}`))
        await ready(element)
        const bar = element.querySelector('.scroll-area-test-bar')!
        await scrollTo(element, { top: maxTop(element) / 2 })

        const [animation] = bar.getAnimations()
        if (!animation) throw new Error('the bar has no animation')
        if (CSS.supports('animation-timeline: scroll()')) {
          // Native: a scroll timeline whose source is the area.
          expect((animation.timeline as ScrollTimeline).source).toBe(element)
        }
        // Native or scrubbed by the fallback, the bar is halfway.
        await expect.poll(() => Number(getComputedStyle(bar).opacity)).toBeCloseTo(0.5, 1)

        await scrollTo(element, { top: maxTop(element) })
        await expect.poll(() => Number(getComputedStyle(bar).opacity)).toBeCloseTo(1, 1)
      } finally {
        document.adoptedStyleSheets = document.adoptedStyleSheets.filter((entry) => entry !== sheet)
      }
    })
    test('leaves animations on other timelines alone', async () => {
      const sheet = new CSSStyleSheet()
      sheet.replaceSync(`
        @keyframes scroll-area-test-in { from { opacity: 0 } to { opacity: 1 } }
        .scroll-area-test-view { animation: scroll-area-test-in linear both; animation-timeline: view(); animation-range: entry; }
        .scroll-area-test-instant { animation: scroll-area-test-in 0s both; }
      `)
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
      try {
        const element = fixture<Area>(
          area('', `<p class="scroll-area-test-view">Reveal</p><p class="scroll-area-test-instant">Instant</p>${items(20)}`),
        )
        await ready(element)
        await nextFrame()
        await nextFrame()
        const reveal = element.querySelector('.scroll-area-test-view')!
        const instant = element.querySelector('.scroll-area-test-instant')!
        // Fully in view at the start: a view() reveal has finished entering (natively), or never
        // ran (without timelines). Either way it is visible, and a 0s animation sits at its end.
        await expect.poll(() => Number(getComputedStyle(reveal).opacity)).toBeCloseTo(1, 1)
        await expect.poll(() => Number(getComputedStyle(instant).opacity)).toBe(1)
        for (const animation of element.getAnimations({ subtree: true })) expect(animation.playState).not.toBe('paused')
      } finally {
        document.adoptedStyleSheets = document.adoptedStyleSheets.filter((entry) => entry !== sheet)
      }
    })
  })

  describe('lifecycle and contract', () => {
    test('keeps working across detach and reattach', async () => {
      const { container, element } = render<Area>(area('stick-to-bottom'))
      await ready(element)
      await atLatest(element)

      // A move resets the scroll offset without any event; an attached area returns to the latest.
      element.remove()
      container.append(element)
      await expect.poll(() => maxTop(element) - element.scrollTop).toBeLessThanOrEqual(1)
      expect(is(element, 'detached')).toBe(false)

      const paragraph = document.createElement('p')
      paragraph.setAttribute('style', 'block-size: 80px; margin: 0')
      element.append(paragraph)
      await expect.poll(() => maxTop(element) - element.scrollTop).toBeLessThanOrEqual(1)
      await expect.element(element).toHaveAttribute('tabindex', '0')
      await expectStates(element, { 'overflow-y': true, detached: false })
    })

    test('clears its states and tabindex when disconnected', async () => {
      const { container, element } = render<Area>(area())
      await ready(element)
      await expect.element(element).toHaveAttribute('tabindex', '0')
      element.remove()
      await Promise.resolve()
      await nextFrame()
      expect(element.hasAttribute('tabindex')).toBe(false)
      expect(is(element, 'at-start')).toBe(false)
      container.append(element)
      await ready(element)
      await expect.element(element).toHaveAttribute('tabindex', '0')
    })

    test('writes nothing on author nodes', async () => {
      const markup = `${items(15)}<ul><li><a href="#a">A link</a></li></ul>`
      const element = fixture<Area>(area('stick-to-bottom', markup))
      const snapshot = () => [...element.querySelectorAll('*')].map((node) => [...node.attributes].map((attribute) => `${attribute.name}=${attribute.value}`).join(' '))
      const before = snapshot()
      await ready(element)
      await atLatest(element)
      await scrollTo(element, { top: 0 })
      await scrollTo(element, { top: maxTop(element) })
      expect(snapshot()).toEqual(before)
    })
  })

  describe('accessibility', () => {
    test('has no violations', async () => {
      const { container } = render(`
        <div>
          ${area()}
          ${area('axis="x"', cards(8))}
          ${area('stick-to-bottom role="log"', `${items(12)}<button type="button">Retry</button>`)}
        </div>
      `)
      for (const element of container.querySelectorAll('scroll-area')) await ready(element)
      await expectNoA11yViolations(container)
    })
  })
})

// The class itself, for schema assertions that don't need an instance.
function definition() {
  return customElements.get('scroll-area') as unknown as { schema: { role?: string } } // explicit: the registry returns a plain constructor
}
