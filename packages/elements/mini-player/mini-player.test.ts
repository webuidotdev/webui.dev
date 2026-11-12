// Browser-mode tests (Vitest + Playwright: Chromium, Firefox, WebKit, plus the polyfill project).
// Tests never import skins: behavior and accessibility must work without CSS.
// Document Picture-in-Picture is a Chromium desktop and Firefox 151 API that needs a real user
// gesture and a top-level page, so the window path runs against a stand-in: a same-origin
// <iframe> whose window plays the picture-in-picture window, in every engine.
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { expectNoA11yViolations } from '@ui/test/axe'
import { fixture, nextFrame, oneEvent, render } from '@ui/test/fixture'
import { drag } from '@ui/test/gestures'
import axe from 'axe-core'
import type { MiniPlayer } from './schema'

type Player = MiniPlayer

// Test-only: keep each element's ElementInternals (no DOM API exposes them, and the test's role
// queries don't read them) to check the host semantics the element sets there.
const internalsOf = new WeakMap<Element, ElementInternals>()
const attachInternals = HTMLElement.prototype.attachInternals
HTMLElement.prototype.attachInternals = function (this: HTMLElement) {
  const internals = attachInternals.call(this)
  internalsOf.set(this, internals)
  return internals
}

const floating = `
  <mini-player id="player" prefer="floating" width="240" height="135">
    <p>Now playing: Harbor at dawn</p>
    <button type="button" commandfor="player" command="--pop-in">Back to page</button>
  </mini-player>
  <button type="button" commandfor="player" command="--pop-out">Pop out</button>
  <button type="button" commandfor="player" command="--toggle">Mini player</button>
`

/** Waits until a morph (view transition) has finished, so real input reaches the page again. */
async function settled(element: Element) {
  await expect.poll(() => element.matches(':state(instant)')).toBe(false)
  await nextFrame()
}

async function popOut(element: Player) {
  const mode = await element.popOut()
  await settled(element)
  return mode
}

/** Stubs `matchMedia` so the reduced-motion query matches; listeners go to the real list. */
function reduceMotion() {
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

interface PictureInPicture {
  requestWindow: ReturnType<typeof vi.fn>
  frame(): HTMLIFrameElement | undefined
  window(): Window & typeof globalThis
}

let restorePictureInPicture: (() => void) | undefined

/** A Document Picture-in-Picture API whose windows are same-origin frames. */
function mockPictureInPicture({ reject = false } = {}): PictureInPicture {
  let frame: HTMLIFrameElement | undefined
  const requestWindow = vi.fn(async () => {
    if (reject) throw new DOMException('Needs a user gesture.', 'NotAllowedError')
    frame = document.createElement('iframe')
    frame.title = 'Picture-in-picture window'
    document.body.append(frame)
    const win = frame.contentWindow!
    const current = frame
    // A frame's window can't close itself; removing the frame is the closest thing (it fires pagehide).
    Object.defineProperty(win, 'close', { configurable: true, value: () => current.isConnected && current.remove() })
    return win
  })
  const previous = Object.getOwnPropertyDescriptor(window, 'documentPictureInPicture')
  Object.defineProperty(window, 'documentPictureInPicture', { configurable: true, writable: true, value: { requestWindow } })
  restorePictureInPicture = () => {
    if (frame?.isConnected) frame.remove()
    if (previous) Object.defineProperty(window, 'documentPictureInPicture', previous)
    else Reflect.deleteProperty(window, 'documentPictureInPicture')
  }
  return {
    requestWindow,
    frame: () => frame,
    window: () => frame!.contentWindow as Window & typeof globalThis,
  }
}

/** No picture-in-picture API at all, as in Safari and on phones. */
function removePictureInPicture() {
  const previous = Object.getOwnPropertyDescriptor(window, 'documentPictureInPicture')
  Object.defineProperty(window, 'documentPictureInPicture', { configurable: true, writable: true, value: undefined })
  restorePictureInPicture = () => {
    if (previous) Object.defineProperty(window, 'documentPictureInPicture', previous)
    else Reflect.deleteProperty(window, 'documentPictureInPicture')
  }
}

afterEach(() => {
  restorePictureInPicture?.()
  restorePictureInPicture = undefined
  vi.restoreAllMocks()
})

// Runs first: the element is still undefined here, so this checks the upgrade path.
describe('before definition', () => {
  test('keeps properties set before upgrade', async () => {
    const element = fixture(`<mini-player><p>Content</p></mini-player>`)
    Object.assign(element, { corner: 'start-start', width: 320 })

    await import('./define')

    expect(customElements.get('mini-player')).toBeDefined()
    const player = element as Player
    expect(player.corner).toBe('start-start')
    expect(player.width).toBe(320)
    await expect.element(element).toHaveAttribute('corner', 'start-start')
    expect(player.mode).toBe('inline')
  })
})

describe('mini-player', () => {
  beforeAll(async () => {
    await import('./define')
  })

  describe('attributes and properties', () => {
    test('reflects corner, parses sizes and keeps defaults', () => {
      const element = fixture<Player>(`<mini-player width="360" height="202"><p>Content</p></mini-player>`)

      expect(element.corner).toBe('end-end')
      expect(element.prefer).toBe('window')
      expect(element.label).toBe('Mini player')
      expect(element.width).toBe(360)
      expect(element.height).toBe(202)

      element.corner = 'start-end'
      expect(element.getAttribute('corner')).toBe('start-end')
      element.setAttribute('corner', 'end-start')
      expect(element.corner).toBe('end-start')
      element.setAttribute('width', 'wide')
      expect(element.width).toBe(0)
    })

    test('is inline until it pops out', async () => {
      const { element } = render<Player>(floating)
      await element.popIn()

      expect(element.mode).toBe('inline')
      expect(element.matches(':state(inline)')).toBe(true)
      expect(element.hasAttribute('popover')).toBe(false)
    })
  })

  describe('floating card', () => {
    test('--pop-out floats the card in its corner and fires popchange', async () => {
      const { element } = render<Player>(floating)
      const changed = oneEvent<CustomEvent>(document, 'popchange')

      await userEvent.click(page.getByRole('button', { name: 'Pop out' }))
      const event = await changed

      expect(event.detail).toEqual({ mode: 'floating' })
      expect(event.bubbles).toBe(true)
      expect(event.cancelable).toBe(false)
      await expect.poll(() => element.matches(':state(floating)')).toBe(true)
      expect(element.matches(':popover-open')).toBe(true)
      expect(element.getAttribute('popover')).toBe('manual')
      expect(element.mode).toBe('floating')

      await settled(element)
      const box = element.getBoundingClientRect()
      const { clientWidth, clientHeight } = document.documentElement
      expect(Math.round(box.width)).toBe(240)
      expect(Math.round(box.height)).toBe(135)
      expect(Math.round(box.right)).toBe(clientWidth)
      expect(Math.round(box.bottom)).toBe(clientHeight)
    })

    test('the floating card is dragged, not panned, even under a page rule for [tabindex]', async () => {
      // The design system's base gives focusable elements `touch-action: manipulation`; the card
      // takes tabindex="0" while it floats, and outer rules beat the shadow root's :host rules.
      const sheet = new CSSStyleSheet()
      // First in the cascade with the design system's layer order, as index.css is on a page.
      sheet.replaceSync(
        '@layer ui.reset, ui.tokens, ui.base, ui.layouts, ui.components, ui.skins, ui.utilities, ui.mechanics; @layer ui.base { :where([tabindex]) { touch-action: manipulation; } }',
      )
      document.adoptedStyleSheets = [sheet, ...document.adoptedStyleSheets]
      try {
        const { element } = render<Player>(floating)
        await popOut(element)
        expect(element.tabIndex).toBe(0)
        expect(getComputedStyle(element).touchAction).toBe('none')
      } finally {
        document.adoptedStyleSheets = document.adoptedStyleSheets.filter((adopted) => adopted !== sheet)
      }
    })

    test('falls back to the card where Document Picture-in-Picture is missing', async () => {
      removePictureInPicture()
      const { element } = render<Player>(floating.replace(' prefer="floating"', ''))

      expect(await popOut(element)).toBe('floating')
      expect(element.matches(':state(floating)')).toBe(true)
    })

    test('is a labelled region that takes focus and hands it back', async () => {
      const { element } = render<Player>(floating)
      const invoker = page.getByRole('button', { name: 'Pop out' })

      await userEvent.click(invoker)
      await settled(element)

      const internals = internalsOf.get(element)
      expect(internals?.role).toBe('region')
      expect(internals?.ariaLabel).toBe('Mini player')
      expect(element.tabIndex).toBe(0)

      await userEvent.click(page.getByRole('button', { name: 'Back to page' }))
      await expect.poll(() => element.mode).toBe('inline')
      await settled(element)

      expect(element.hasAttribute('tabindex')).toBe(false)
      expect(element.hasAttribute('popover')).toBe(false)
      await expect.element(invoker).toHaveFocus()
      expect(internals?.role).toBeNull()
    })

    test('label sets the default name; aria-label still wins', async () => {
      const { element } = render<Player>(floating.replace('prefer="floating"', 'prefer="floating" label="Lecteur"'))
      await popOut(element)
      expect(internalsOf.get(element)?.ariaLabel).toBe('Lecteur')
      await element.popIn()

      element.setAttribute('aria-label', 'Now playing')
      await popOut(element)
      // The author's attribute wins over the default in ElementInternals.
      await expect.element(element).toHaveAccessibleName('Now playing')
      expect(internalsOf.get(element)?.ariaLabel).toBe('Lecteur')
    })

    test('--toggle pops out and in, and keeps aria-pressed on its invokers', async () => {
      const { element } = render<Player>(floating)
      const toggle = page.getByRole('button', { name: 'Mini player' })
      await userEvent.hover(toggle)
      await expect.element(toggle).toHaveAttribute('aria-pressed', 'false')

      await userEvent.click(toggle)
      await expect.poll(() => element.mode).toBe('floating')
      await expect.element(toggle).toHaveAttribute('aria-pressed', 'true')
      await settled(element)

      await userEvent.click(toggle)
      await expect.poll(() => element.mode).toBe('inline')
      await expect.element(toggle).toHaveAttribute('aria-pressed', 'false')
    })

    test('methods: popOut, popIn and toggle resolve with the mode', async () => {
      const { element } = render<Player>(floating)

      expect(await popOut(element)).toBe('floating')
      expect(await element.popOut()).toBe('floating')
      expect(await element.toggle()).toBe('inline')
      expect(await element.toggle()).toBe('floating')
      await element.popIn()
      expect(element.mode).toBe('inline')
    })

    test('comes back into the page when something else hides the popover', async () => {
      const { element } = render<Player>(floating)
      await popOut(element)
      const changed = oneEvent<CustomEvent>(element, 'popchange')

      element.hidePopover()

      expect((await changed).detail.mode).toBe('inline')
      expect(element.hasAttribute('popover')).toBe(false)
    })

    test('drag: a slow drop settles in the nearest corner', async () => {
      const { element, query } = render<Player>(floating)
      await popOut(element)
      const { clientWidth, clientHeight } = document.documentElement
      const cornered = oneEvent<CustomEvent>(element, 'cornerchange')

      await drag(query('p'), { dx: -(clientWidth - 300), dy: -(clientHeight - 200), steps: 16, duration: 240, settle: 150 })

      expect((await cornered).detail).toEqual({ corner: 'start-start' })
      expect(element.corner).toBe('start-start')
      expect(element.matches(':state(corner-start-start)')).toBe(true)
      expect(element.matches(':state(dragging)')).toBe(false)
      await expect.poll(() => Math.round(element.getBoundingClientRect().left), { timeout: 3000 }).toBe(0)
      await expect.poll(() => Math.round(element.getBoundingClientRect().top), { timeout: 3000 }).toBe(0)
      await expect.poll(() => element.getAnimations().length, { timeout: 3000 }).toBe(0)
    })

    test('drag: a flick is thrown to the corner it points at', async () => {
      const { element, query } = render<Player>(floating)
      await popOut(element)

      // 150 px up: on its own the card's center stays in the lower half, the momentum carries it up.
      await drag(query('p'), { dy: -150, steps: 5, duration: 40 })

      await expect.poll(() => element.corner).toBe('start-end')
    })

    test('drag: presses on controls and short moves never drag', async () => {
      const { element, query } = render<Player>(floating)
      await popOut(element)
      const moved = vi.fn()
      element.addEventListener('cornerchange', moved)

      await drag(query('button'), { dx: -600, dy: -400, steps: 10, duration: 100, settle: 100 })
      await drag(query('p'), { dx: -4, dy: -4, steps: 2 })

      expect(moved).not.toHaveBeenCalled()
      expect(element.corner).toBe('end-end')
      expect(element.matches(':state(dragging)')).toBe(false)
    })

    test('drag: only the handle drags when there is one', async () => {
      const { element, query } = render<Player>(`
        <mini-player id="player" prefer="floating" width="240">
          <header data-part="handle"><span>Live chat</span></header>
          <p>Messages</p>
        </mini-player>
      `)
      await popOut(element)
      const { clientWidth, clientHeight } = document.documentElement

      await drag(query('p'), { dx: -(clientWidth - 300), dy: -(clientHeight - 200), steps: 10, duration: 150, settle: 120 })
      expect(element.corner).toBe('end-end')

      await drag(query('header span'), { dx: -(clientWidth - 300), dy: -(clientHeight - 200), steps: 10, duration: 150, settle: 120 })
      await expect.poll(() => element.corner).toBe('start-start')
    })

    test('drag under reduced motion lands on the default spring, without bounce', async () => {
      reduceMotion()
      const { element, query } = render<Player>(floating)
      await popOut(element)
      const { clientWidth } = document.documentElement

      await drag(query('p'), { dx: -(clientWidth - 300), steps: 10, duration: 150, settle: 120 })

      await expect.poll(() => element.corner).toBe('end-start')
      // Gentler, not zero (DESIGN.md): the card travels on, and never passes the edge.
      const lefts: number[] = []
      await expect
        .poll(
          () => {
            lefts.push(element.getBoundingClientRect().left)
            return element.getAnimations().length
          },
          { timeout: 3000, interval: 16 },
        )
        .toBe(0)
      expect(Math.min(...lefts)).toBeGreaterThanOrEqual(-0.5)
      expect(Math.round(element.getBoundingClientRect().left)).toBe(0)
    })

    test('drag: pressing a card in flight stops it; letting go finishes the trip', async () => {
      const { element, query } = render<Player>(floating)
      await popOut(element)
      const { clientWidth } = document.documentElement

      // A slow drop from far away: a long spring back to the bottom right.
      await drag(query('p'), { dx: -(clientWidth / 2 - 200), steps: 10, duration: 150, settle: 120 })
      await expect.poll(() => element.getAnimations().some((animation) => animation.playState === 'running')).toBe(true)

      const card = query('p')
      const at = { clientX: 5, clientY: 5, pointerId: 7, isPrimary: true, bubbles: true, composed: true, button: 0 }
      card.dispatchEvent(new PointerEvent('pointerdown', at))
      const held = element.getBoundingClientRect().left
      await nextFrame()
      await nextFrame()
      await nextFrame()
      expect(element.getBoundingClientRect().left).toBeCloseTo(held, 0)
      expect(element.getAnimations().every((animation) => animation.playState !== 'running')).toBe(true)

      window.dispatchEvent(new PointerEvent('pointerup', at))
      await expect.poll(() => element.getAnimations().length, { timeout: 3000 }).toBe(0)
      expect(Math.round(element.getBoundingClientRect().right)).toBe(clientWidth)
    })

    test('the drop spring is one replace-mode animation', async () => {
      const { element, query } = render<Player>(floating)
      await popOut(element)

      await drag(query('p'), { dy: -150, steps: 5, duration: 40 })

      let animations: Animation[] = []
      await expect.poll(() => (animations = element.getAnimations()).length).toBeGreaterThan(0)
      expect(animations).toHaveLength(1)
      const effect = animations[0]?.effect
      expect(effect instanceof KeyframeEffect ? effect.composite : null).toBe('replace')
    })

    test('keyboard: arrows move the focused card between corners, Escape pops it in', async () => {
      const { element } = render<Player>(floating)
      await userEvent.click(page.getByRole('button', { name: 'Pop out' }))
      await settled(element)
      const corners: string[] = []
      element.addEventListener('cornerchange', (event) => corners.push((event as CustomEvent).detail.corner))

      element.focus()
      await userEvent.keyboard('{ArrowUp}')
      expect(element.corner).toBe('start-end')
      await userEvent.keyboard('{ArrowLeft}')
      expect(element.corner).toBe('start-start')
      await userEvent.keyboard('{ArrowDown}')
      expect(element.corner).toBe('end-start')
      await userEvent.keyboard('{ArrowDown}')
      await userEvent.keyboard('{ArrowRight}')
      expect(corners).toEqual(['start-end', 'start-start', 'end-start', 'end-end'])
      // Keyboard moves don't animate.
      expect(element.getAnimations()).toHaveLength(0)

      await userEvent.keyboard('{Escape}')
      await expect.poll(() => element.mode).toBe('inline')
      await expect.element(page.getByRole('button', { name: 'Pop out' })).toHaveFocus()
    })

    test('keyboard: left and right follow the writing direction', async () => {
      const { element } = render<Player>(`<div dir="rtl">${floating}</div>`)
      const player = element.querySelector('mini-player') as Player
      await popOut(player)

      player.focus()
      // end-end is the bottom left in a right-to-left page.
      await userEvent.keyboard('{ArrowRight}')
      expect(player.corner).toBe('end-start')
      expect(Math.round(player.getBoundingClientRect().right)).toBe(document.documentElement.clientWidth)
    })

    test('--corner moves to data-corner, or clockwise from a grabber handle', async () => {
      const { element } = render<Player>(`
        <mini-player id="player" prefer="floating" width="240">
          <button type="button" data-part="handle" commandfor="player" command="--corner" aria-label="Move to the next corner"></button>
          <p>Timer</p>
        </mini-player>
        <button type="button" commandfor="player" command="--corner" data-corner="start-start">Top left</button>
      `)
      const grabber = page.getByRole('button', { name: 'Move to the next corner' })
      const grabberElement = element.querySelector('[data-part="handle"]') as HTMLButtonElement
      await userEvent.hover(page.getByRole('button', { name: 'Top left' }))
      await expect.poll(() => grabberElement.hidden).toBe(true)

      await popOut(element)
      await expect.element(grabber).toBeVisible()
      // A card with a grabber isn't a tab stop of its own: the grabber is.
      expect(element.hasAttribute('tabindex')).toBe(false)

      await userEvent.click(grabber)
      expect(element.corner).toBe('end-start')
      await userEvent.click(grabber)
      expect(element.corner).toBe('start-start')
      await userEvent.click(grabber)
      expect(element.corner).toBe('start-end')

      await userEvent.click(page.getByRole('button', { name: 'Top left' }))
      expect(element.corner).toBe('start-start')

      ;(await grabber.findElement()).focus()
      await userEvent.keyboard('{ArrowDown}')
      expect(element.corner).toBe('end-start')

      await element.popIn()
      expect(grabberElement.hidden).toBe(true)
    })

    test('shows the card again when it is moved in the same task', async () => {
      const { container, element } = render<Player>(floating)
      await popOut(element)
      const other = document.createElement('div')
      container.append(other)

      // A framework reordering: the removal closes the popover without a toggle event.
      other.before(element)

      await expect.poll(() => element.matches(':popover-open')).toBe(true)
      expect(element.mode).toBe('floating')
    })

    test('keeps working across detach and reattach', async () => {
      const { container, element } = render<Player>(floating)
      await popOut(element)

      element.remove()
      await expect.poll(() => element.hasAttribute('popover')).toBe(false)
      container.prepend(element)

      await expect.poll(() => element.mode).toBe('inline')
      expect(await popOut(element)).toBe('floating')
      expect(element.matches(':popover-open')).toBe(true)
    })
  })

  describe('picture-in-picture window', () => {
    const windowed = `
      <mini-player id="player" width="240" height="135" aria-label="Harbor at dawn">
        <p>Now playing</p>
        <div data-scroller style="overflow: auto; block-size: 40px"><div style="block-size: 400px">Captions</div></div>
        <button type="button" commandfor="player" command="--pop-in">Back to tab</button>
        <p slot="placeholder">Playing in a window</p>
      </mini-player>
      <button type="button" commandfor="player" command="--pop-out">Pop out</button>
    `

    test('moves the content into the window and back, firing popchange', async () => {
      const pip = mockPictureInPicture()
      const { element, query } = render<Player>(windowed)
      const now = query('p')
      const placeholder = query('[slot="placeholder"]')
      expect(placeholder.checkVisibility()).toBe(false)
      const changes: string[] = []
      element.addEventListener('popchange', (event) => changes.push((event as CustomEvent).detail.mode))

      await userEvent.click(page.getByRole('button', { name: 'Pop out' }))

      await expect.poll(() => element.mode).toBe('window')
      expect(pip.requestWindow).toHaveBeenCalledWith({ width: 240, height: 135 })
      const win = pip.window()
      const holder = win.document.body.firstElementChild!
      expect(holder.localName).toBe('mini-player')
      expect(holder.id).toBe('player')
      expect(holder.getAttribute('aria-label')).toBe('Harbor at dawn')
      expect(holder.matches(':state(window)')).toBe(true)
      expect(now.ownerDocument).toBe(win.document)
      expect(holder.contains(now)).toBe(true)
      expect(placeholder.parentElement).toBe(element)
      expect(placeholder.checkVisibility()).toBe(true)
      expect(win.document.title).toBe('Harbor at dawn')

      // "Back to tab" inside the window reaches the stand-in through its id.
      ;(holder.querySelector('button') as HTMLButtonElement).click()

      await expect.poll(() => element.mode).toBe('inline')
      expect(now.ownerDocument).toBe(document)
      expect(element.firstElementChild).toBe(now)
      expect(pip.frame()?.isConnected).toBe(false)
      expect(placeholder.checkVisibility()).toBe(false)
      expect(changes).toEqual(['window', 'inline'])
    })

    test('closing the window brings the content back', async () => {
      const pip = mockPictureInPicture()
      const { element, query } = render<Player>(windowed)
      const now = query('p')
      expect(await element.popOut()).toBe('window')
      const changed = oneEvent<CustomEvent>(element, 'popchange')

      pip.window().dispatchEvent(new Event('pagehide'))

      expect((await changed).detail.mode).toBe('inline')
      expect(now.ownerDocument).toBe(document)
      expect(element.firstElementChild).toBe(now)
    })

    test('--pop-in from the page closes the window', async () => {
      const pip = mockPictureInPicture()
      render(windowed + `<button type="button" commandfor="player" command="--pop-in">Bring back</button>`)
      await userEvent.click(page.getByRole('button', { name: 'Pop out' }))
      await expect.poll(() => pip.frame()?.isConnected).toBe(true)

      await userEvent.click(page.getByRole('button', { name: 'Bring back' }))

      await expect.poll(() => pip.frame()?.isConnected).toBe(false)
      await expect.element(page.getByText('Now playing')).toBeInTheDocument()
    })

    test('copies the page look and keeps scroll offsets and focus', async () => {
      const pip = mockPictureInPicture()
      const probe = new CSSStyleSheet()
      probe.replaceSync('[data-probe] { color: rgb(1, 2, 3); }')
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, probe]
      document.documentElement.dataset.colorScheme = 'dark'
      try {
        const { element, query } = render<Player>(windowed.replace('<p>Now playing</p>', '<p data-probe>Now playing</p>'))
        const probed = query('[data-probe]')
        const scroller = query('[data-scroller]')
        scroller.scrollTop = 120
        const back = query('button')
        back.focus()

        expect(await element.popOut()).toBe('window')
        const win = pip.window()

        expect(win.document.documentElement.dataset.colorScheme).toBe('dark')
        expect(win.getComputedStyle(probed).color).toBe('rgb(1, 2, 3)')
        await expect.poll(() => scroller.scrollTop).toBe(120)
        await expect.poll(() => win.document.activeElement).toBe(back)

        await element.popIn()
        expect(scroller.ownerDocument).toBe(document)
        await expect.poll(() => scroller.scrollTop).toBe(120)
        await expect.element(back).toHaveFocus()
      } finally {
        document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => sheet !== probe)
        delete document.documentElement.dataset.colorScheme
      }
    })

    test('opens the floating card when the window is refused', async () => {
      const pip = mockPictureInPicture({ reject: true })
      const { element } = render<Player>(windowed)

      expect(await element.popOut()).toBe('floating')
      expect(pip.requestWindow).toHaveBeenCalledOnce()
      expect(element.matches(':popover-open')).toBe(true)
    })

    test('prefer="floating" and popOut({ mode }) skip the window', async () => {
      const pip = mockPictureInPicture()
      const { element } = render<Player>(windowed)

      expect(await element.popOut({ mode: 'floating' })).toBe('floating')
      await element.popIn()
      element.prefer = 'floating'
      expect(await element.popOut()).toBe('floating')
      expect(pip.requestWindow).not.toHaveBeenCalled()
    })

    test('a second pop-out while the window opens waits for the first', async () => {
      const pip = mockPictureInPicture()
      const { element } = render<Player>(windowed)

      const [first, second] = await Promise.all([element.popOut(), element.popOut()])

      expect([first, second]).toEqual(['window', 'window'])
      expect(pip.requestWindow).toHaveBeenCalledOnce()
    })

    test('returns the content when the element is removed', async () => {
      const pip = mockPictureInPicture()
      const { element, query } = render<Player>(windowed)
      const now = query('p')
      await element.popOut()

      element.remove()

      await expect.poll(() => now.ownerDocument).toBe(document)
      expect(element.contains(now)).toBe(true)
      expect(pip.frame()?.isConnected).toBe(false)
    })
  })

  describe('regressions', () => {
    /** An author sheet: the pop-out button shows only in the page, the pop-in button only outside it. */
    function outSheet() {
      const sheet = new CSSStyleSheet()
      sheet.replaceSync(`
        mini-player:is(:state(floating), :state(window)) .when-inline,
        mini-player:not(:state(floating), :state(window)) .when-out { display: none; }
      `)
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
      return () => (document.adoptedStyleSheets = document.adoptedStyleSheets.filter((entry) => entry !== sheet))
    }

    const inCard = `
      <mini-player id="player" prefer="floating" width="240">
        <p>Harbor at dawn</p>
        <button type="button" class="when-inline" commandfor="player" command="--pop-out">Open mini player</button>
        <button type="button" class="when-out" commandfor="player" command="--pop-in">Back to the page</button>
      </mini-player>
    `

    test('a pop-out button that hides once the card floats hands focus to the card', async () => {
      const remove = outSheet()
      try {
        const { element } = render<Player>(inCard)
        const button = page.getByRole('button', { name: 'Open mini player' })
        ;(await button.findElement()).focus()

        await userEvent.keyboard('{Enter}')

        await expect.poll(() => element.mode).toBe('floating')
        await nextFrame()
        expect(document.activeElement).toBe(element)

        await userEvent.keyboard('{Escape}')
        await expect.poll(() => element.mode).toBe('inline')
        await expect.element(button).toHaveFocus()
      } finally {
        remove()
      }
    })

    test('with a grabber, the grabber takes that focus', async () => {
      const remove = outSheet()
      try {
        const { element, query } = render<Player>(inCard.replace('<p>', '<button type="button" data-part="handle" commandfor="player" command="--corner"></button><p>'))
        ;(await page.getByRole('button', { name: 'Open mini player' }).findElement()).focus()

        await userEvent.keyboard('{Enter}')

        await expect.poll(() => element.mode).toBe('floating')
        await nextFrame()
        expect(document.activeElement).toBe(query('[data-part="handle"]'))
      } finally {
        remove()
      }
    })

    test('Escape closes a layer open inside the card first', async () => {
      const { element, query } = render<Player>(`
        <mini-player id="player" prefer="floating" width="240">
          <button type="button" popovertarget="quality">Quality</button>
          <div id="quality" popover><button type="button">1080p</button></div>
        </mini-player>
      `)
      await popOut(element)
      const menu = query('#quality')
      menu.showPopover()
      ;(menu.querySelector('button') as HTMLButtonElement).focus()

      await userEvent.keyboard('{Escape}')

      await expect.poll(() => menu.matches(':popover-open')).toBe(false)
      expect(element.mode).toBe('floating')

      ;(query('button') as HTMLButtonElement).focus()
      await userEvent.keyboard('{Escape}')
      await expect.poll(() => element.mode).toBe('inline')
    })

    test('rapid toggles run in order and end where the last one points', async () => {
      const { element } = render<Player>(floating)
      const changes: string[] = []
      element.addEventListener('popchange', (event) => changes.push((event as CustomEvent).detail.mode))

      // Whether the first one shows the card for a moment depends on the morph; either way it ends in the page.
      const [first, second] = await Promise.all([element.toggle(), element.toggle()])
      expect(['floating', 'inline']).toContain(first)
      expect(second).toBe('inline')
      expect(element.mode).toBe('inline')

      await Promise.all([element.popOut(), element.popIn()])
      expect(element.mode).toBe('inline')

      await element.popOut()
      await Promise.all([element.popIn(), element.popOut()])
      expect(element.mode).toBe('floating')
      await element.popIn()

      // Each change fires once.
      for (let index = 1; index < changes.length; index++) expect(changes[index]).not.toBe(changes[index - 1])
    })

    test('rapid morphs: a pop-in during a pending pop-out keeps the card in the page', async () => {
      const { element } = render<Player>(floating)
      const changes: string[] = []
      element.addEventListener('popchange', (event) => changes.push((event as CustomEvent).detail.mode))

      const first = element.popOut({ morph: true })
      const second = element.popIn({ morph: true })
      await Promise.all([first, second])
      await settled(element)

      expect(element.mode).toBe('inline')
      expect(element.matches(':popover-open')).toBe(false)
      expect(new Set(changes).size).toBe(changes.length)
    })

    test('two --toggle clicks in a row leave the player in the page, not pressed', async () => {
      const { element } = render<Player>(floating)
      const toggle = page.getByRole('button', { name: 'Mini player' })
      await userEvent.hover(toggle)
      const invoker = (await toggle.findElement()) as HTMLButtonElement
      await expect.poll(() => invoker.getAttribute('aria-pressed')).toBe('false')

      invoker.click()
      invoker.click()

      await expect.poll(() => element.mode).toBe('inline')
      await settled(element)
      expect(element.mode).toBe('inline')
      expect(invoker.getAttribute('aria-pressed')).toBe('false')
    })

    test('without a skin, a grabber is hidden before the element activates', () => {
      const { query } = render(`
        <mini-player id="player"><button type="button" data-part="handle" commandfor="player" command="--corner">Move</button><p>Timer</p></mini-player>
      `)
      expect(query('[data-part="handle"]').checkVisibility()).toBe(false)
    })

    test('a grabber without a name gets one', async () => {
      const { container, element, query } = render<Player>(`
        <mini-player id="player" prefer="floating" width="240"><button type="button" data-part="handle" commandfor="player" command="--corner"></button><p>Timer</p></mini-player>
      `)
      await popOut(element)
      await expect.element(query('[data-part="handle"]')).toHaveAccessibleName('Move to the next corner')
      await expectNoA11yViolations(container)
    })

    test('the fade path holds :state(starting) for one style change and waits for :state(ending)', async () => {
      const sheet = new CSSStyleSheet()
      sheet.replaceSync(`
        mini-player:state(floating) { transition: opacity 120ms linear; }
        mini-player:state(floating):is(:state(starting), :state(ending)) { opacity: 0; }
        mini-player:state(floating):state(starting) { transition: none; }
      `)
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
      try {
        const { element } = render<Player>(floating)
        await element.popOut({ morph: false })
        expect(element.matches(':state(starting)')).toBe(false)
        expect(element.getAnimations().some((animation) => 'transitionProperty' in animation)).toBe(true)
        await expect.poll(() => element.getAnimations().length).toBe(0)

        const back = element.popIn({ morph: false })
        expect(element.matches(':state(ending)')).toBe(true)
        expect(element.matches(':popover-open')).toBe(true)
        await back
        expect(element.matches(':state(ending)')).toBe(false)
        expect(element.mode).toBe('inline')
      } finally {
        document.adoptedStyleSheets = document.adoptedStyleSheets.filter((entry) => entry !== sheet)
      }
    })

    test('window: a child rendered into the host while the content is out goes to the window', async () => {
      const pip = mockPictureInPicture()
      const { element } = render<Player>(`
        <mini-player id="player" width="240" height="135"><p>Lecture</p></mini-player>
      `)
      expect(await element.popOut()).toBe('window')
      const holder = pip.window().document.body.firstElementChild!

      const back = document.createElement('button')
      back.setAttribute('commandfor', 'player')
      back.setAttribute('command', '--pop-in')
      back.textContent = 'Back to page'
      element.append(back)

      await expect.poll(() => back.ownerDocument).toBe(pip.window().document)
      expect(holder.lastElementChild).toBe(back)

      await element.popIn()
      expect(element.lastElementChild).toBe(back)
      expect(element.firstElementChild?.textContent).toBe('Lecture')
    })

    test('window: --toggle invokers in the window report aria-pressed, and focus stays on a visible control', async () => {
      const pip = mockPictureInPicture()
      const remove = outSheet()
      try {
        const { element, query } = render<Player>(`
          <mini-player id="player" width="240" height="135">
            <p>Lecture</p>
            <button type="button" class="when-inline" commandfor="player" command="--toggle">Open mini player</button>
            <button type="button" class="when-out" commandfor="player" command="--toggle">Back to the page</button>
          </mini-player>
        `)
        const open = query('.when-inline')
        const back = query('.when-out')
        open.focus()

        expect(await element.popOut()).toBe('window')

        expect(open.getAttribute('aria-pressed')).toBe('true')
        expect(back.getAttribute('aria-pressed')).toBe('true')
        await expect.poll(() => pip.window().document.activeElement).toBe(back)
      } finally {
        remove()
      }
    })

    test('window: the moved content has no accessibility violations', async () => {
      const pip = mockPictureInPicture()
      const { element } = render<Player>(`
        <mini-player id="player" width="240" height="135" aria-label="Harbor at dawn">
          <p>Now playing</p>
          <button type="button" commandfor="player" command="--pop-in">Back to the page</button>
        </mini-player>
      `)
      expect(await element.popOut()).toBe('window')
      const win = pip.window() as Window & typeof globalThis & { axe?: typeof axe }
      const script = win.document.createElement('script')
      script.textContent = axe.source
      win.document.head.append(script)
      const holder = win.document.body.firstElementChild!
      const { violations } = await win.axe!.run(holder, { resultTypes: ['violations'] })
      expect(violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')).toEqual([])
    })
  })

  test('has no accessibility violations inline, floating and in a window', async () => {
    const { container, element } = render<Player>(floating)
    await expectNoA11yViolations(container)

    await popOut(element)
    await expectNoA11yViolations(container)
    await element.popIn()

    mockPictureInPicture()
    element.prefer = 'window'
    await element.popOut()
    await expectNoA11yViolations(container)
  })
})
