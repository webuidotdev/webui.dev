// Browser-mode tests for <pop-over> (Chromium, Firefox, WebKit; native and polyfill projects).
// Tests never import the skin: behavior and accessibility must work without CSS. The few tests
// about exit animations add their own transition to a panel, as a skin would.
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest'
import { page, server, userEvent } from 'vitest/browser'
import { expectNoA11yViolations } from '@ui/test/axe'
import { fixture, nextFrame, oneEvent, render } from '@ui/test/fixture'
import { drag, swipe } from '@ui/test/gestures'
import type { PopOver } from './schema'

const MENU = `
  <button type="button" commandfor="actions" command="toggle-popover">Actions</button>
  <pop-over id="actions" popover>
    <div role="dialog" aria-label="Actions">
      <button type="button">Rename</button>
      <button type="button">Duplicate</button>
    </div>
  </pop-over>
`

const rect = (element: Element) => element.getBoundingClientRect()
const isOpen = (element: Element) => element.matches(':popover-open')
const hasState = (element: Element, name: string) => element.matches(`:state(${name})`)
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const sheets: CSSStyleSheet[] = []
/** Test-only CSS, as a skin or an app would add it. */
function css(text: string) {
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(text)
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  sheets.push(sheet)
}

afterEach(() => {
  document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => !sheets.includes(sheet))
  sheets.length = 0
  vi.restoreAllMocks()
})

/** Opens with a real click on the invoker and waits for the first placement measurement. */
async function openWith(invoker: Element, popover: Element) {
  await userEvent.click(invoker)
  await expect.poll(() => isOpen(popover)).toBe(true)
}

// Runs first: the element is still undefined here, so this checks the upgrade path.
describe('before definition', () => {
  test('keeps properties set before upgrade', async () => {
    const { query } = render(MENU)
    const element = query<PopOver>('pop-over')
    Object.assign(element, { open: true, placement: 'block-start', offset: '12px' })

    await import('./define')

    expect(customElements.get('pop-over')).toBeDefined()
    expect(element.placement).toBe('block-start')
    expect(element.offset).toBe('12px')
    await expect.poll(() => isOpen(element)).toBe(true)
    expect(element.open).toBe(true)
    await expect.element(element).toHaveAttribute('open')
    // Anchored to its invoker, which it found on its own.
    await expect.poll(() => hasState(element, 'side-top') || hasState(element, 'side-bottom')).toBe(true)
  })
})

describe('pop-over', () => {
  beforeAll(async () => {
    await import('./define')
  })

  test('adds popover="auto" when the attribute is missing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const element = fixture<PopOver>('<pop-over id="bare"><p>Content</p></pop-over>')
    expect(element.getAttribute('popover')).toBe('auto')
    expect(element.popover).toBe('auto')
    if (import.meta.env.DEV) expect(warn).toHaveBeenCalled()
  })

  test('reflects open and flip, and reads the other attributes', async () => {
    const { query } = render(MENU)
    const element = query<PopOver>('pop-over')
    expect(element.placement).toBe('block-end span-inline-end')
    expect(element.offset).toBe('8px')
    expect(element.flip).toBe(true)
    expect(element.matchWidth).toBe(false)
    expect(element.morph).toBe(false)
    expect(element.adaptive).toBe('')

    element.setAttribute('placement', 'inline-end')
    element.setAttribute('match-width', '')
    element.setAttribute('adaptive', '(width < 40rem)')
    expect(element.placement).toBe('inline-end')
    expect(element.matchWidth).toBe(true)
    expect(element.adaptive).toBe('(width < 40rem)')

    element.flip = false
    expect(element.getAttribute('flip')).toBe('false')
    element.setAttribute('flip', '')
    expect(element.flip).toBe(true)

    element.morph = true
    expect(element.hasAttribute('morph')).toBe(true)
  })

  test('opens from a commandfor click, anchored below its invoker', async () => {
    const { query } = render(MENU)
    const invoker = query('button[commandfor]')
    const element = query<PopOver>('pop-over')

    // The behavior loads on the first hover or focus of an invoker.
    await userEvent.hover(invoker)
    await expect.element(invoker).toHaveAttribute('aria-expanded', 'false')
    await openWith(invoker, element)

    expect(getComputedStyle(element).getPropertyValue('position-area')).not.toBe('none')
    await expect.poll(() => hasState(element, 'side-bottom')).toBe(true)
    expect(hasState(element, 'align-start')).toBe(true)
    expect(hasState(element, 'open')).toBe(true)
    expect(rect(element).top).toBeCloseTo(rect(invoker).bottom + 8, 0)
    expect(rect(element).left).toBeCloseTo(rect(invoker).left, 0)
    expect(getComputedStyle(element).getPropertyValue('--transform-origin').trim()).toMatch(/px top$/)
    expect(getComputedStyle(element).getPropertyValue('--anchor-width').trim()).toBe(`${Math.round(rect(invoker).width * 100) / 100}px`)
    await expect.element(invoker).toHaveAttribute('aria-expanded', 'true')
    await expect.element(element).toHaveAttribute('open')
    // Implicit anchoring: nothing written on the invoker.
    expect(invoker.getAttribute('style')).toBeNull()

    await userEvent.click(invoker)
    await expect.poll(() => isOpen(element)).toBe(false)
    await expect.element(element).not.toHaveAttribute('open')
    await expect.element(invoker).toHaveAttribute('aria-expanded', 'false')
    expect(hasState(element, 'open')).toBe(false)
  })

  test('flips to the other side near the viewport edge', async () => {
    css('#near-bottom { position: fixed; inset-block-end: 12px; inset-inline-start: 40px; }')
    const { query } = render(`
      <button id="near-bottom" type="button" commandfor="flipping" command="toggle-popover">Filter</button>
      <pop-over id="flipping" popover>
        <div style="block-size: 160px; inline-size: 200px">Filters</div>
      </pop-over>
    `)
    const invoker = query('#near-bottom')
    const element = query<PopOver>('pop-over')

    await openWith(invoker, element)

    await expect.poll(() => hasState(element, 'side-top')).toBe(true)
    expect(hasState(element, 'side-bottom')).toBe(false)
    expect(rect(element).bottom).toBeCloseTo(rect(invoker).top - 8, 0)
    // Read through the panel, which inherits it: Firefox's getComputedStyle() leaves custom
    // properties out on the host itself while a position-try fallback applies.
    expect(getComputedStyle(query('#flipping > div')).getPropertyValue('--transform-origin').trim()).toMatch(/px bottom$/)
  })

  test('takes placement, offset and match-width', async () => {
    css('#wide-invoker { inline-size: 240px; }')
    const { query } = render(`
      <button id="wide-invoker" type="button" commandfor="placed" command="toggle-popover">Choose a plan</button>
      <pop-over id="placed" popover placement="block-end" offset="16" match-width>
        <div>Plans</div>
      </pop-over>
    `)
    const invoker = query('#wide-invoker')
    const element = query<PopOver>('pop-over')

    await openWith(invoker, element)

    const summary = () => `${['side-top', 'side-bottom', 'align-start', 'align-center', 'align-end'].filter((name) => hasState(element, name))} ${JSON.stringify(rect(element))} ${JSON.stringify(rect(invoker))}`
    await expect.poll(summary).toContain('align-center')
    expect(rect(element).top).toBeCloseTo(rect(invoker).bottom + 16, 0)
    expect(rect(element).width).toBeCloseTo(rect(invoker).width, 0)

    element.placement = 'inline-end'
    await expect.poll(() => hasState(element, 'side-right')).toBe(true)
    expect(rect(element).left).toBeCloseTo(rect(invoker).right + 16, 0)
  })

  test('Escape and outside presses close it, and focus returns to the invoker', async () => {
    const { query } = render(`
      <button type="button" commandfor="rename" command="toggle-popover">Rename</button>
      <pop-over id="rename" popover>
        <form role="dialog" aria-label="Rename file">
          <label>Name <input name="name" value="Notes" autofocus></label>
        </form>
      </pop-over>
      <p>Outside</p>
    `)
    const invoker = query('button')
    const element = query<PopOver>('pop-over')

    invoker.focus()
    await userEvent.keyboard('{Enter}')
    await expect.poll(() => isOpen(element)).toBe(true)
    await expect.poll(() => document.activeElement).toBe(query('input'))
    // Opened from the keyboard: no entrance animation.
    expect(hasState(element, 'instant')).toBe(true)

    await userEvent.keyboard('{Escape}')
    await expect.poll(() => isOpen(element)).toBe(false)
    expect(document.activeElement).toBe(invoker)

    await openWith(invoker, element)
    expect(hasState(element, 'instant')).toBe(false)
    await userEvent.click(query('p'))
    await expect.poll(() => isOpen(element)).toBe(false)
  })

  test('takes the native popover commands and popovertarget', async () => {
    const { query } = render(`
      <button id="show" type="button" commandfor="commands" command="show-popover">Show</button>
      <button id="target" type="button" popovertarget="commands">Toggle</button>
      <pop-over id="commands" popover="manual">
        <div>
          <p>Commands</p>
          <button id="hide" type="button" commandfor="commands" command="hide-popover">Close</button>
        </div>
      </pop-over>
    `)
    const element = query<PopOver>('pop-over')

    await userEvent.click(query('#show'))
    await expect.poll(() => isOpen(element)).toBe(true)
    await userEvent.click(query('#show'))
    expect(isOpen(element)).toBe(true)
    await userEvent.click(query('#hide'))
    await expect.poll(() => isOpen(element)).toBe(false)

    await userEvent.click(query('#target'))
    await expect.poll(() => isOpen(element)).toBe(true)
    // Grows out of the invoker that opened it.
    await expect.poll(() => rect(element).top).toBeCloseTo(rect(query('#target')).bottom + 8, 0)
    await expect.element(query('#target')).toHaveAttribute('aria-expanded', 'true')
    // The close button inside is not an opener.
    expect(query('#hide').hasAttribute('aria-expanded')).toBe(false)
    await userEvent.click(query('#target'))
    await expect.poll(() => isOpen(element)).toBe(false)
  })

  test('keeps native toggle events: beforetoggle can cancel opening, toggle does not bubble', async () => {
    const { container, query } = render(MENU)
    const element = query<PopOver>('pop-over')
    const invoker = query('button[commandfor]')
    const bubbled: Event[] = []
    container.addEventListener('toggle', (event) => bubbled.push(event))

    element.addEventListener('beforetoggle', (event) => event.preventDefault(), { once: true })
    await userEvent.click(invoker)
    await wait(50)
    expect(isOpen(element)).toBe(false)
    expect(element.open).toBe(false)

    const toggled = oneEvent<ToggleEvent>(element, 'toggle')
    await userEvent.click(invoker)
    const event = await toggled
    expect(event).toBeInstanceOf(ToggleEvent)
    expect(event.newState).toBe('open')
    expect(bubbled).toHaveLength(0)
  })

  test('open shows and hides it, and follows native changes', async () => {
    const { query } = render(MENU)
    const invoker = query('button[commandfor]')
    const element = query<PopOver>('pop-over')

    element.open = true
    await expect.poll(() => isOpen(element)).toBe(true)
    // Anchored to its first invoker, which isn't the source here: the anchor is named.
    await expect.poll(() => hasState(element, 'side-bottom')).toBe(true)
    expect(rect(element).top).toBeCloseTo(rect(invoker).bottom + 8, 0)

    element.removeAttribute('open')
    await expect.poll(() => isOpen(element)).toBe(false)

    element.showPopover({ source: invoker })
    await expect.poll(() => element.open).toBe(true)
    element.hidePopover()
    await expect.poll(() => element.open).toBe(false)
    await expect.element(element).not.toHaveAttribute('open')
  })

  test('stays rendered and in place while it animates out, then leaves no trace on the invoker', async () => {
    css(`
      #leaving > div { transition: opacity 120ms linear; }
      #leaving:state(ending) > div { opacity: 0; }
    `)
    const { query } = render(`
      <button type="button" commandfor="leaving" command="toggle-popover">Share</button>
      <pop-over id="leaving" popover><div>Share options</div></pop-over>
    `)
    const invoker = query('button')
    const element = query<PopOver>('pop-over')
    await openWith(invoker, element)
    await expect.poll(() => hasState(element, 'side-bottom')).toBe(true)
    const open = rect(element)

    await userEvent.click(invoker)
    await expect.poll(() => isOpen(element)).toBe(false)
    expect(hasState(element, 'ending')).toBe(true)
    await nextFrame()
    // Still rendered where it was: the anchor is named while the implicit one is gone.
    expect(rect(element).top).toBeCloseTo(open.top, 0)
    expect(rect(element).left).toBeCloseTo(open.left, 0)
    expect(invoker.style.getPropertyValue('anchor-name')).toMatch(/^--anchor-\d+$/)

    await expect.poll(() => hasState(element, 'ending')).toBe(false)
    expect(rect(element).width).toBe(0)
    expect(invoker.getAttribute('style') ?? '').toBe('')
  })

  test('centers a popover that has no anchor', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const element = fixture<PopOver>('<pop-over id="lonely" popover><div style="inline-size: 200px; block-size: 100px">Alone</div></pop-over>')
    element.showPopover()
    await expect.poll(() => Math.round(rect(element).left + rect(element).width / 2)).toBe(Math.round(innerWidth / 2))
    expect(Math.round(rect(element).top + rect(element).height / 2)).toBe(Math.round(innerHeight / 2))
    if (import.meta.env.DEV) expect(warn).toHaveBeenCalled()
  })

  test('nested popovers stay open together and close one at a time', async () => {
    const { query } = render(`
      <button id="outer-invoker" type="button" commandfor="outer" command="toggle-popover">More</button>
      <pop-over id="outer" popover>
        <div>
          <button id="inner-invoker" type="button" commandfor="inner" command="toggle-popover">Share</button>
          <pop-over id="inner" popover placement="inline-end span-block-end"><div>Share with</div></pop-over>
        </div>
      </pop-over>
    `)
    const outer = query<PopOver>('#outer')
    const inner = query<PopOver>('#inner')

    await openWith(query('#outer-invoker'), outer)
    await openWith(query('#inner-invoker'), inner)
    expect(isOpen(outer)).toBe(true)
    await expect.poll(() => hasState(inner, 'side-right')).toBe(true)

    await userEvent.keyboard('{Escape}')
    await expect.poll(() => isOpen(inner)).toBe(false)
    expect(isOpen(outer)).toBe(true)
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => isOpen(outer)).toBe(false)
  })

  test('keeps working across detach and reattach', async () => {
    const { container, query } = render(MENU)
    const invoker = query('button[commandfor]')
    const element = query<PopOver>('pop-over')
    await openWith(invoker, element)

    element.remove()
    container.append(element)
    await expect.poll(() => isOpen(element)).toBe(true)
    await expect.poll(() => hasState(element, 'side-bottom')).toBe(true)

    element.remove()
    await wait(0)
    container.append(element)
    await expect.poll(() => isOpen(element)).toBe(true)
    await userEvent.click(invoker)
    await expect.poll(() => isOpen(element)).toBe(false)
  })

  test('takes no pointer input while it animates out', async () => {
    css(`
      #fading > div { transition: opacity 600ms linear; }
      #fading:state(ending) > div { opacity: 0; }
    `)
    const { query } = render(`
      <button type="button" commandfor="fading" command="toggle-popover">Share</button>
      <pop-over id="fading" popover><div><button id="fading-copy" type="button">Copy link</button></div></pop-over>
    `)
    const element = query<PopOver>('pop-over')
    const copy = query('#fading-copy')
    await openWith(query('button[commandfor]'), element)
    await expect.poll(() => hasState(element, 'side-bottom')).toBe(true)

    element.hidePopover()
    await expect.poll(() => hasState(element, 'ending')).toBe(true)
    const box = rect(copy)
    expect(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)).not.toBe(copy)
    expect(getComputedStyle(element).pointerEvents).toBe('none')
  })

  test('removed while open, it leaves no expanded state or anchor rule behind', async () => {
    css(`
      #removed > div { transition: opacity 300ms linear; }
      #removed:state(ending) > div { opacity: 0; }
    `)
    const { query } = render(`
      <button type="button" commandfor="removed" command="toggle-popover">Filters</button>
      <pop-over id="removed" popover><div>Filters</div></pop-over>
    `)
    const invoker = query('button')
    const element = query<PopOver>('pop-over')
    await openWith(invoker, element)
    await expect.element(invoker).toHaveAttribute('aria-expanded', 'true')

    // Closing names the anchor in a document rule; removing the element mid-exit must take it back.
    await userEvent.click(invoker)
    await expect.poll(() => hasState(element, 'ending')).toBe(true)
    element.remove()
    await wait(50)
    expect(invoker.hasAttribute('aria-expanded')).toBe(false)
    const rules = document.adoptedStyleSheets.flatMap((sheet) => [...sheet.cssRules].map((rule) => rule.cssText)).join('\n')
    expect(rules).not.toMatch(/pop-over:state\(anchor-/)
  })

  test('an open popover removed and inserted again shows again, and so does its expanded state', async () => {
    const { container, query } = render(MENU)
    const invoker = query('button[commandfor]')
    const element = query<PopOver>('pop-over')
    await openWith(invoker, element)
    await expect.element(invoker).toHaveAttribute('aria-expanded', 'true')

    element.remove()
    await wait(50)
    expect(invoker.hasAttribute('aria-expanded')).toBe(false)
    container.append(element)
    await expect.poll(() => isOpen(element)).toBe(true)
    await expect.element(invoker).toHaveAttribute('aria-expanded', 'true')
  })

  test('keeps aria-expanded on invokers added or retargeted after it loaded', async () => {
    const { container, query } = render(MENU)
    const first = query('button[commandfor]')
    const element = query<PopOver>('pop-over')
    await userEvent.hover(first)
    await expect.element(first).toHaveAttribute('aria-expanded', 'false')

    const late = document.createElement('button')
    late.type = 'button'
    late.textContent = 'More actions'
    late.setAttribute('commandfor', 'actions')
    late.setAttribute('command', 'toggle-popover')
    container.append(late)
    await expect.element(late).toHaveAttribute('aria-expanded', 'false')

    await openWith(late, element)
    await expect.element(late).toHaveAttribute('aria-expanded', 'true')
    await expect.element(first).toHaveAttribute('aria-expanded', 'true')

    late.setAttribute('commandfor', 'elsewhere')
    await expect.poll(() => late.hasAttribute('aria-expanded')).toBe(false)
    element.hidePopover()
    await expect.element(first).toHaveAttribute('aria-expanded', 'false')
  })

  test('an open that a listener cancels never shows as expanded', async () => {
    const { query } = render(MENU)
    const invoker = query('button[commandfor]')
    const element = query<PopOver>('pop-over')
    await userEvent.hover(invoker)
    await expect.element(invoker).toHaveAttribute('aria-expanded', 'false')

    const seen: Array<string | null> = []
    const observer = new MutationObserver(() => seen.push(invoker.getAttribute('aria-expanded')))
    observer.observe(invoker, { attributes: true, attributeFilter: ['aria-expanded'] })
    element.addEventListener('beforetoggle', (event) => event.preventDefault(), { once: true })
    await userEvent.click(invoker)
    await wait(100)
    observer.disconnect()
    expect(isOpen(element)).toBe(false)
    expect(seen).not.toContain('true')
  })

  test('logical placements follow the direction of the popover, in a right-to-left subtree and page', async () => {
    const markup = `
      <div style="display: flex; justify-content: center; padding-block: 40px">
        <button type="button" commandfor="rtl" command="toggle-popover">Filter</button>
      </div>
      <pop-over id="rtl" popover><div style="inline-size: 160px">Filters</div></pop-over>
    `
    const check = async () => {
      const { query, container } = render(`<div dir="rtl">${markup}</div>`)
      const invoker = query('button')
      const element = query<PopOver>('pop-over')
      await openWith(invoker, element)
      // block-end span-inline-end: below, growing toward the inline end, which is the left here.
      await expect.poll(() => Math.round(rect(element).right)).toBe(Math.round(rect(invoker).right))
      expect(rect(element).top).toBeCloseTo(rect(invoker).bottom + 8, 0)
      await expect.poll(() => hasState(element, 'align-start')).toBe(true)

      element.hidePopover()
      element.placement = 'inline-end'
      await openWith(invoker, element)
      // Before the anchor on the left, 8px away.
      await expect.poll(() => Math.round(rect(element).right)).toBe(Math.round(rect(invoker).left - 8))
      element.hidePopover()
      container.remove()
    }

    // Firefox places top-layer anchored boxes wrongly under any right-to-left ancestor of a
    // left-to-right page, whatever position-area or justify-self says; the page case works there.
    if (server.browser !== 'firefox') await check()
    document.documentElement.dir = 'rtl'
    try {
      await check()
    } finally {
      document.documentElement.removeAttribute('dir')
    }
  })

  test('has no accessibility violations, closed and open', async () => {
    const { container, query } = render(MENU)
    await expectNoA11yViolations(container)
    await openWith(query('button[commandfor]'), query('pop-over'))
    await expectNoA11yViolations(container)
  })
})

describe('hover card', () => {
  beforeAll(async () => {
    await import('./define')
  })

  const CARD = `
    <p class="byline">Written by <a href="#ada" interestfor="profile">Ada Lovelace</a>.</p>
    <pop-over id="profile" popover="hint" placement="block-start">
      <div>
        <p>Ada Lovelace</p>
        <a href="#follow">Follow</a>
      </div>
    </pop-over>
  `
  const interestSupported = () =>
    'interestForElement' in HTMLButtonElement.prototype || (globalThis as { interestForPolyfillInstalled?: boolean }).interestForPolyfillInstalled === true

  test('interestfor hover opens it after the delay', async ({ skip }) => {
    // The native project has no interest invokers in Firefox and WebKit; the polyfill project covers them.
    if (!interestSupported()) skip('interest invokers are neither native nor polyfilled here')
    css('.byline { margin-block-start: 240px; }')
    const { query } = render(CARD)
    const link = query('a[interestfor]')
    const element = query<PopOver>('pop-over')

    await userEvent.hover(link)
    await wait(150)
    expect(isOpen(element)).toBe(false)
    await expect.poll(() => isOpen(element), { timeout: 2000 }).toBe(true)
    await expect.poll(() => hasState(element, 'side-top')).toBe(true)
    expect(rect(element).bottom).toBeCloseTo(rect(link).top - 8, 0)
  })

  test('a long press on touch opens it, and a manual card closes on Escape and outside presses', async () => {
    const { query } = render(CARD.replace('popover="hint"', 'popover="manual"'))
    const link = query('a[interestfor]')
    const element = query<PopOver>('pop-over')
    // Wake the element the way a touch does: pointerover on the invoker.
    link.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'touch' }))
    await nextFrame()

    const at = { clientX: rect(link).left + 4, clientY: rect(link).top + 4, pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true }
    link.dispatchEvent(new PointerEvent('pointerdown', at))
    await wait(650)
    expect(isOpen(element)).toBe(true)
    link.dispatchEvent(new PointerEvent('pointerup', at))
    // The click that follows the long press doesn't follow the link.
    const click = new MouseEvent('click', { bubbles: true, cancelable: true })
    link.dispatchEvent(click)
    expect(click.defaultPrevented).toBe(true)

    await userEvent.keyboard('{Escape}')
    await expect.poll(() => isOpen(element)).toBe(false)

    link.dispatchEvent(new PointerEvent('pointerdown', at))
    await wait(650)
    link.dispatchEvent(new PointerEvent('pointerup', at))
    expect(isOpen(element)).toBe(true)
    await userEvent.click(query('p'), { position: { x: 2, y: 2 } })
    await expect.poll(() => isOpen(element)).toBe(false)
  })

  test('links the card with aria-details where interest invokers are polyfilled', async () => {
    const { query } = render(CARD)
    const link = query('a[interestfor]')
    link.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }))
    if ('interestForElement' in HTMLAnchorElement.prototype) {
      // Native: the browser exposes the relationship itself.
      await nextFrame()
      expect(link.hasAttribute('aria-details')).toBe(false)
    } else {
      await expect.element(link).toHaveAttribute('aria-details', 'profile')
    }
  })

  test('has no accessibility violations when open', async () => {
    const { container, query } = render(CARD)
    const element = query<PopOver>('pop-over')
    element.showPopover({ source: query('a') })
    await expect.poll(() => isOpen(element)).toBe(true)
    await expectNoA11yViolations(container)
  })
})

describe('sheet presentation', () => {
  beforeAll(async () => {
    await import('./define')
  })

  afterEach(async () => {
    await page.viewport(1280, 720)
  })

  const SHEET = `
    <button type="button" commandfor="share" command="toggle-popover">Share</button>
    <pop-over id="share" popover adaptive="(width < 40rem)">
      <div role="dialog" aria-label="Share" style="block-size: 240px">
        <button type="button">Copy link</button>
      </div>
    </pop-over>
  `

  test('adaptive switches the presentation when the viewport is resized', async () => {
    const { query } = render(SHEET)
    const invoker = query('button')
    const element = query<PopOver>('pop-over')
    const panel = query('[role=dialog]')

    await openWith(invoker, element)
    await expect.poll(() => hasState(element, 'side-bottom')).toBe(true)
    expect(hasState(element, 'sheet')).toBe(false)

    await page.viewport(400, 700)
    await expect.poll(() => hasState(element, 'sheet')).toBe(true)
    expect(isOpen(element)).toBe(true)
    // A full-viewport sheet, the panel resting at the bottom.
    await expect.poll(() => Math.round(rect(panel).bottom)).toBe(Math.round(rect(element).bottom))
    expect(rect(element).height).toBeCloseTo(innerHeight, 0)
    expect(hasState(element, 'side-bottom')).toBe(false)

    await page.viewport(1280, 720)
    await expect.poll(() => hasState(element, 'sheet')).toBe(false)
    expect(isOpen(element)).toBe(true)
    await expect.poll(() => hasState(element, 'side-bottom')).toBe(true)
    expect(rect(element).top).toBeCloseTo(rect(invoker).bottom + 8, 0)
  })

  /** A mouse drag from dispatched pointer events: the same path in every engine. */
  async function mouseDrag(target: Element, dy: number, { steps = 8, interval = 16, rest = 0 } = {}) {
    const box = rect(target)
    const x = box.left + box.width / 2
    const y = box.top + 20
    const init = (clientY: number) => ({ clientX: x, clientY, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: 1, bubbles: true, cancelable: true, composed: true })
    target.dispatchEvent(new PointerEvent('pointerdown', init(y)))
    for (let step = 1; step <= steps; step++) {
      await wait(interval)
      target.dispatchEvent(new PointerEvent('pointermove', init(y + (dy * step) / steps)))
    }
    await wait(rest)
    target.dispatchEvent(new PointerEvent('pointerup', { ...init(y + dy), buttons: 0 }))
  }

  test('dragging the sheet down with the mouse closes it; a small drag settles back', async () => {
    await page.viewport(400, 700)
    const { query } = render(SHEET)
    const element = query<PopOver>('pop-over')
    const panel = query('[role=dialog]')
    await openWith(query('button'), element)
    await expect.poll(() => hasState(element, 'sheet')).toBe(true)
    await expect.poll(() => Math.round(rect(panel).bottom)).toBe(700)

    // Slow and short: it settles back at the open detent.
    await mouseDrag(panel, 50, { rest: 150 })
    await expect.poll(() => hasState(element, 'dragging'), { timeout: 2000 }).toBe(false)
    await expect.poll(() => Math.round(rect(panel).bottom)).toBe(700)
    expect(isOpen(element)).toBe(true)

    // A flick down closes it, however short.
    await mouseDrag(panel, 60, { steps: 4, interval: 10 })
    await expect.poll(() => isOpen(element), { timeout: 2000 }).toBe(false)
    expect(hasState(element, 'dragging')).toBe(false)
  })

  test('swiping the sheet down on a touch screen closes it', async ({ skip }) => {
    // Real touch input (native scrolling and snapping) comes from CDP, which only Chromium has;
    // the mouse path above runs everywhere.
    if (server.browser !== 'chromium') skip('touch input needs CDP')
    await page.viewport(400, 700)
    const { query } = render(SHEET)
    const element = query<PopOver>('pop-over')
    const panel = query('[role=dialog]')
    await openWith(query('button'), element)
    await expect.poll(() => Math.round(rect(panel).bottom)).toBe(700)

    const input = await swipe(panel, { dy: 320, steps: 12, duration: 180 })
    expect(input).toBe('touch')
    await expect.poll(() => isOpen(element), { timeout: 3000 }).toBe(false)
  })

  test('a press on the dimmed area closes it', async () => {
    await page.viewport(400, 700)
    const { query } = render(SHEET)
    const element = query<PopOver>('pop-over')
    await openWith(query('button'), element)
    await expect.poll(() => hasState(element, 'sheet')).toBe(true)

    await userEvent.click(element, { position: { x: 200, y: 40 } })
    await expect.poll(() => isOpen(element)).toBe(false)
  })

  test('keys that scroll up keep the sheet open', async () => {
    await page.viewport(400, 700)
    const { query } = render(SHEET)
    const element = query<PopOver>('pop-over')
    const panel = query('[role=dialog]')
    await openWith(query('button'), element)
    await expect.poll(() => Math.round(rect(panel).bottom)).toBe(700)
    const copy = query<HTMLButtonElement>('[role=dialog] button')

    for (const key of ['{ArrowUp}', '{PageUp}', '{Home}', '{Shift>} {/Shift}']) {
      copy.focus()
      await userEvent.keyboard(key)
      await wait(400)
      expect(isOpen(element), key).toBe(true)
      expect(Math.round(rect(panel).bottom), key).toBe(700)
    }
  })

  test('focus leaving the sheet closes it', async () => {
    await page.viewport(400, 700)
    const { query } = render(`${SHEET}<input id="after" aria-label="After">`)
    const element = query<PopOver>('pop-over')
    await openWith(query('button'), element)
    await expect.poll(() => hasState(element, 'sheet')).toBe(true)

    query<HTMLButtonElement>('[role=dialog] button').focus()
    await userEvent.keyboard('{Tab}')
    await expect.poll(() => isOpen(element)).toBe(false)
  })

  test('an anchored popover stays open when focus leaves it', async () => {
    const { query } = render(`${SHEET}<input id="after" aria-label="After">`)
    const element = query<PopOver>('pop-over')
    await openWith(query('button'), element)
    await expect.poll(() => hasState(element, 'side-bottom')).toBe(true)

    query<HTMLInputElement>('#after').focus()
    await wait(100)
    expect(isOpen(element)).toBe(true)
  })

  test('has no accessibility violations as a sheet', async () => {
    await page.viewport(400, 700)
    const { container, query } = render(SHEET)
    await openWith(query('button'), query('pop-over'))
    await expectNoA11yViolations(container)
  })
})

describe('morph', () => {
  beforeAll(async () => {
    await import('./define')
  })

  const MORPH = `
    <button type="button" commandfor="compose" command="toggle-popover">New message</button>
    <pop-over id="compose" popover morph>
      <div role="dialog" aria-label="New message"><p>To</p></div>
    </pop-over>
  `

  test('opens out of its invoker with a view transition, and closes back into it', async () => {
    const { query } = render(MORPH)
    const invoker = query('button')
    const element = query<PopOver>('pop-over')
    const panel = query('[role=dialog]')
    const start = vi.spyOn(document, 'startViewTransition')

    // Hover first, as a pointer does, so the behavior is loaded before the click.
    await userEvent.hover(invoker)
    await userEvent.click(invoker)
    await expect.poll(() => start.mock.calls.length).toBe(1)
    await expect.poll(() => isOpen(element)).toBe(true)
    // The panel carries the shared name while the transition runs, and loses it after.
    await expect.poll(() => getComputedStyle(panel).viewTransitionName).toBe('none')
    expect(panel.hasAttribute('id')).toBe(false)

    await userEvent.click(invoker)
    await expect.poll(() => start.mock.calls.length).toBe(2)
    await expect.poll(() => isOpen(element)).toBe(false)
    await expect.poll(() => getComputedStyle(invoker).viewTransitionName).toBe('none')
  })

  test('a press during the morph finishes it and keeps the popover open', async () => {
    css('::view-transition-group(*) { animation-duration: 3s; }')
    const { query } = render(`
      <button type="button" commandfor="grow" command="toggle-popover">New message</button>
      <pop-over id="grow" popover morph>
        <div role="dialog" aria-label="New message"><button id="grow-send" type="button">Send</button></div>
      </pop-over>
    `)
    const invoker = query('button[commandfor]')
    const element = query<PopOver>('pop-over')
    const start = vi.spyOn(document, 'startViewTransition')
    await userEvent.hover(invoker)
    await userEvent.click(invoker)
    await expect.poll(() => start.mock.calls.length).toBe(1)
    await expect.poll(() => isOpen(element)).toBe(true)
    // explicit: the spy's results hold the running transition
    const running = start.mock.results[0]?.value as ViewTransition
    await running.ready.catch(() => {})

    // A real press on the panel's button while the transition still runs.
    await drag(query('#grow-send'), { steps: 1 })
    await running.finished.catch(() => {})
    await wait(100)
    expect(isOpen(element)).toBe(true)
  })

  test('opens the regular way under reduced motion, keeping its fade', async () => {
    const matchMedia = window.matchMedia.bind(window)
    vi.spyOn(window, 'matchMedia').mockImplementation((query: string) =>
      query.includes('prefers-reduced-motion')
        ? ({ matches: query.includes('reduce'), media: query, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false } as MediaQueryList)
        : matchMedia(query),
    )
    const { query } = render(MORPH)
    const invoker = query('button')
    const element = query<PopOver>('pop-over')
    const start = vi.spyOn(document, 'startViewTransition')

    await userEvent.hover(invoker)
    await userEvent.click(invoker)
    await expect.poll(() => isOpen(element)).toBe(true)
    expect(start).not.toHaveBeenCalled()
    // No morph, but not instant either: the skin's opacity fade still runs.
    expect(hasState(element, 'instant')).toBe(false)

    await userEvent.click(invoker)
    await expect.poll(() => isOpen(element)).toBe(false)
    expect(start).not.toHaveBeenCalled()
  })
})
