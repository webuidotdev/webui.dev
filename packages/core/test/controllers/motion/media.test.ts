import { afterEach, describe, expect, it, vi } from 'vitest'
import { readKeyboardInset, useKeyboardInset } from '../../../src/controllers/keyboard-inset'
import { prefersReducedMotion, useReducedMotion } from '../../../src/controllers/reduced-motion'
import { cleanup, inScope } from './harness'

const restores: (() => void)[] = []

afterEach(() => {
  for (const restore of restores.splice(0)) restore()
  vi.restoreAllMocks()
  cleanup()
})

/** A `matchMedia` whose result the test flips, firing `change` like the platform does. */
function controllableMedia(initial: boolean) {
  const target = new EventTarget()
  let matches = initial
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        get matches() {
          return matches
        },
        media: query,
        onchange: null,
        addEventListener: target.addEventListener.bind(target),
        removeEventListener: target.removeEventListener.bind(target),
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: target.dispatchEvent.bind(target),
      }) as MediaQueryList, // explicit: a structural stand-in for the platform object
  )
  return (next: boolean) => {
    matches = next
    target.dispatchEvent(new Event('change'))
  }
}

/** A visual viewport the test resizes, like an on-screen keyboard would. */
function fakeViewport(height: number) {
  const viewport = Object.assign(new EventTarget(), { height, width: window.innerWidth, offsetTop: 0, offsetLeft: 0, scale: 1 })
  vi.spyOn(window, 'visualViewport', 'get').mockReturnValue(viewport as unknown as VisualViewport) // explicit: structural stand-in
  return viewport
}

describe('useReducedMotion', () => {
  it('reflects the media query and follows changes until disposed', () => {
    const set = controllableMedia(false)
    expect(prefersReducedMotion()).toBe(false)
    const { result, stop } = inScope(() => useReducedMotion())
    expect(result.value).toBe(false)
    set(true)
    expect(result.value).toBe(true)
    expect(prefersReducedMotion()).toBe(true)
    stop()
    set(false)
    expect(result.value).toBe(true)
  })
})

describe('useKeyboardInset', () => {
  it('is 0 without an on-screen keyboard', () => {
    const { result } = inScope(() => useKeyboardInset())
    expect(result.value).toBe(0)
  })

  it('reads the covered height from the visual viewport, once per frame', async () => {
    const viewport = fakeViewport(window.innerHeight - 320)
    const { result } = inScope(() => useKeyboardInset())
    expect(result.value).toBe(320)
    viewport.height = window.innerHeight - 280
    viewport.dispatchEvent(new Event('resize'))
    viewport.dispatchEvent(new Event('scroll'))
    await expect.poll(() => result.value).toBe(280)
    // The browser scrolled the visual viewport to reveal the focused field.
    viewport.offsetTop = 80
    viewport.dispatchEvent(new Event('scroll'))
    await expect.poll(() => result.value).toBe(200)
    viewport.height = window.innerHeight
    viewport.offsetTop = 0
    viewport.dispatchEvent(new Event('resize'))
    await expect.poll(() => result.value).toBe(0)
  })

  it('ignores pinch-zoom, which shrinks the visual viewport too', () => {
    const viewport = fakeViewport(window.innerHeight / 2)
    viewport.scale = 2
    expect(readKeyboardInset(0)).toBe(0)
    expect(readKeyboardInset(150)).toBe(150)
  })

  it('uses the VirtualKeyboard geometry when the app opted into overlaysContent', async () => {
    const keyboard = Object.assign(new EventTarget(), { overlaysContent: true, boundingRect: new DOMRectReadOnly(0, 500, 400, 300) })
    Object.defineProperty(navigator, 'virtualKeyboard', { configurable: true, get: () => keyboard })
    restores.push(() => Reflect.deleteProperty(navigator, 'virtualKeyboard'))
    const { result } = inScope(() => useKeyboardInset())
    expect(result.value).toBe(300)
    keyboard.boundingRect = new DOMRectReadOnly(0, 800, 400, 0)
    keyboard.dispatchEvent(new Event('geometrychange'))
    await expect.poll(() => result.value).toBe(0)
    // Read-only: the global setting is never changed.
    expect(keyboard.overlaysContent).toBe(true)
  })
})
