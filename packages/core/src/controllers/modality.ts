/**
 * Input modality: the kind of input the person used last, keyboard or pointer.
 *
 * DESIGN.md: keyboard-initiated actions never animate. A `command` event or a script call says
 * nothing about how it was triggered, so elements ask this module instead. One set of passive
 * capture listeners on the window serves every element on the page; it starts with the first
 * caller (`trackModality()`, `useModality()`, or the first `modality()` read).
 *
 * - `keydown` sets `keyboard`, except for a lone modifier (a shortcut in progress, Shift+click).
 * - `pointerdown` sets `pointer`.
 * - `pointermove` sets `pointer` only when the pointer really moved. WebKit dispatches a
 *   `pointermove` at the resting cursor when a popover appears under it, which must not turn a
 *   keyboard open into a pointer one.
 */

export type Modality = 'keyboard' | 'pointer'

const MODIFIERS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'AltGraph', 'CapsLock', 'Fn'])

let current: Modality = 'pointer'
let listening = false
let lastX = Number.NaN
let lastY = Number.NaN

function pointerAt(event: PointerEvent) {
  lastX = event.clientX
  lastY = event.clientY
}

/** Starts tracking (idempotent). Call it at setup, so the input that precedes the first read is seen. */
export function trackModality() {
  if (listening || typeof window === 'undefined') return
  listening = true
  const options = { capture: true, passive: true }
  window.addEventListener(
    'keydown',
    (event) => {
      if (!MODIFIERS.has(event.key)) current = 'keyboard'
    },
    options,
  )
  window.addEventListener(
    'pointerdown',
    (event) => {
      current = 'pointer'
      pointerAt(event)
    },
    options,
  )
  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.clientX !== lastX || event.clientY !== lastY) current = 'pointer'
      pointerAt(event)
    },
    options,
  )
}

/** The modality of the latest input (`pointer` until the first input). */
export function modality(): Modality {
  trackModality()
  return current
}

/**
 * Where the pointer was last seen (viewport pixels), or `null` before any pointer input. WebKit
 * sends a `pointermove` at this very point when a popover appears under a resting mouse: a move
 * there is not a movement.
 */
export function lastPointer(): { x: number; y: number } | null {
  trackModality()
  return Number.isNaN(lastX) ? null : { x: lastX, y: lastY }
}

/** True when the latest input was a key press: the action it caused must not animate. */
export const keyboardInitiated = () => modality() === 'keyboard'

/**
 * Starts tracking at setup and returns the readers. The readers are plain functions, not refs:
 * modality changes on every input, and nothing should re-render because of it.
 */
export function useModality() {
  trackModality()
  return { modality, keyboardInitiated }
}
