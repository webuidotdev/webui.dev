import { vi } from 'vitest'
import { userEvent } from 'vitest/browser'

// Shared fixtures come from the overlay harness; the helpers below are specific to motion tests.
export { cleanup, css, frame, h, inScope, sleep } from '../overlay/harness'

/** Resolves on the next `scrollend` of `target` (or after `timeout` ms where it never fires). */
export function scrollEnd(target: EventTarget, timeout = 1500) {
  return new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, timeout)
    target.addEventListener(
      'scrollend',
      () => {
        clearTimeout(timer)
        resolve()
      },
      { once: true },
    )
  })
}

/**
 * Stubs `matchMedia` so `matches` comes from `matching`; listeners still go to the real query list.
 * Restored by `vi.restoreAllMocks()`.
 */
export function stubMatchMedia(matching: (query: string) => boolean) {
  // Captured before the spy replaces it: on `window` (a [Global] object) it is an own property.
  const original = window.matchMedia.bind(window)
  return vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => {
    const real = original(query)
    const fake = {
      matches: matching(query),
      media: query,
      onchange: null,
      addEventListener: real.addEventListener.bind(real),
      removeEventListener: real.removeEventListener.bind(real),
      addListener: real.addListener.bind(real),
      removeListener: real.removeListener.bind(real),
      dispatchEvent: real.dispatchEvent.bind(real),
    }
    return fake as MediaQueryList // explicit: a structural stand-in for the platform object
  })
}

/** Temporarily removes a platform property (polyfill mode). Returns a restore function. */
export function hide(target: object, key: PropertyKey) {
  const owner = findOwner(target, key)
  if (!owner) return () => {}
  const descriptor = Object.getOwnPropertyDescriptor(owner, key)
  Reflect.deleteProperty(owner, key)
  return () => {
    if (descriptor) Object.defineProperty(owner, key, descriptor)
  }
}

function findOwner(target: object, key: PropertyKey): object | null {
  for (let current: object | null = target; current; current = Object.getPrototypeOf(current)) {
    if (Object.prototype.hasOwnProperty.call(current, key)) return current
  }
  return null
}

/**
 * True when real mouse input reaches this page. Firefox drops Playwright mouse input to pages in
 * the background, which is where test files run when several run in parallel (keyboard input
 * still arrives). Tests that need the mouse skip there instead of failing on the harness.
 */
export async function mouseReaches(el: Element) {
  let reached = false
  const mark = () => {
    reached = true
  }
  el.addEventListener('pointermove', mark)
  await userEvent.hover(el, { position: { x: 2, y: 2 } })
  await userEvent.hover(el, { position: { x: 4, y: 4 } })
  el.removeEventListener('pointermove', mark)
  return reached
}

export const NO_MOUSE = 'mouse input does not reach this background page (run with --no-file-parallelism)'

/**
 * Blocks the main thread for `ms` (a synchronous wait). Synthetic events carry the time they are
 * created as `timeStamp`, so a sequence dispatched with busy waits in between has known spacing
 * that no frame, timer or input-delivery delay can stretch. Keep it short.
 */
export function busyWait(ms: number) {
  const until = performance.now() + ms
  while (performance.now() < until) {
    // Spin: timers and frames can't run until the sequence is done.
  }
}

/**
 * Dispatches a synthetic primary-button pointer event at `target` (bubbling and composed, like
 * real input). Untrusted: no pointer capture and no default actions, only listeners run.
 */
export function pointer(target: EventTarget, type: string, clientX: number, clientY: number, init: PointerEventInit = {}) {
  const event = new PointerEvent(type, {
    pointerId: 41,
    pointerType: 'mouse',
    isPrimary: true,
    button: type === 'pointermove' ? -1 : 0,
    buttons: type === 'pointerup' || type === 'pointercancel' ? 0 : 1,
    clientX,
    clientY,
    bubbles: true,
    composed: true,
    cancelable: true,
    ...init,
  })
  target.dispatchEvent(event)
  return event
}
