// Gesture helpers for browser-mode tests. Each helper sends real input through Playwright
// (see commands.ts), so pointer capture, native scrolling, snap and momentum behave as they
// do for users. Coordinates are CSS pixels.
//
//   await drag(handle, { dy: 240, steps: 12, duration: 200 })
//   const input = await swipe(scroller, { dx: -300 })   // 'touch' on Chromium, 'mouse' elsewhere
//   await wheel(scroller, { dy: 400, steps: 4 })
//   await longPress(item, { pointer: 'touch' })
//   await scrollEnd(scroller)
import { commands, page } from 'vitest/browser'
import type { Locator } from 'vitest/browser'
import type { DragOptions, GestureInput, LongPressOptions, SwipeOptions, WheelOptions } from './gesture-options.ts'

export type { DragOptions, GestureInput, LongPressOptions, Point, SwipeOptions, WheelOptions } from './gesture-options.ts'

declare module 'vitest/browser' {
  interface BrowserCommands {
    pointerDrag: (selector: string, options?: DragOptions) => Promise<void>
    touchSwipe: (selector: string, options?: SwipeOptions) => Promise<GestureInput>
    pointerWheel: (selector: string, options?: WheelOptions) => Promise<void>
    pointerLongPress: (selector: string, options?: LongPressOptions) => Promise<GestureInput>
  }
}

export type Target = Element | Locator

function selectorOf(target: Target) {
  return target instanceof Element ? page.elementLocator(target).selector : target.selector
}

/** Mouse drag: press, move `dx`/`dy` in `steps` over `duration` ms, release. */
export function drag(target: Target, options: DragOptions = {}) {
  return commands.pointerDrag(selectorOf(target), options)
}

/** Touch swipe (real touch input on Chromium; a mouse drag in Firefox and WebKit). Resolves with the input used. */
export function swipe(target: Target, options: SwipeOptions = {}) {
  return commands.touchSwipe(selectorOf(target), options)
}

/** Wheel or trackpad scroll over the target, split into `steps` events. */
export function wheel(target: Target, options: WheelOptions = {}) {
  return commands.pointerWheel(selectorOf(target), options)
}

/** Press and hold. Resolves with the input used. */
export function longPress(target: Target, options: LongPressOptions = {}) {
  return commands.pointerLongPress(selectorOf(target), options)
}

/**
 * Resolves after the next `scrollend` on the scroller, or after `timeout` ms when no scroll
 * happens. Use it before snap assertions, then assert with `expect.poll`.
 */
export function scrollEnd(scroller: Element | Window = window, { timeout = 1000 } = {}) {
  return new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer)
      scroller.removeEventListener('scrollend', done)
      resolve()
    }
    const timer = setTimeout(done, timeout)
    scroller.addEventListener('scrollend', done)
  })
}
