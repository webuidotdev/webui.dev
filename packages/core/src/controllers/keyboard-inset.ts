import { getCurrentScope, onScopeDispose, shallowRef } from '../reactivity'
// How much of the layout viewport's bottom the on-screen keyboard covers, in CSS px.
// The VirtualKeyboard API (Chromium) reports it when the app opted into `overlaysContent`;
// this never changes that global setting. Otherwise the visual viewport tells: the keyboard
// shrinks it (iOS Safari; Chromium with the default `interactive-widget=resizes-visual`).
// With `resizes-content` the layout viewport shrinks too, and the inset is correctly 0.

/** The VirtualKeyboard API is not in the DOM typings. */
interface VirtualKeyboard extends EventTarget {
  readonly boundingRect: DOMRectReadOnly
  readonly overlaysContent: boolean
}

function virtualKeyboard() {
  return (navigator as Navigator & { virtualKeyboard?: VirtualKeyboard }).virtualKeyboard
}

/** The current keyboard inset, or `previous` while the page is pinch-zoomed (zoom shrinks the visual viewport too). */
export function readKeyboardInset(previous = 0) {
  if (typeof window === 'undefined') return 0
  const keyboard = virtualKeyboard()
  if (keyboard?.overlaysContent) return Math.max(0, Math.round(keyboard.boundingRect.height))
  const viewport = window.visualViewport
  if (!viewport) return 0
  if (viewport.scale > 1.01) return previous
  return Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop))
}

/** The keyboard inset as a ref, updated at most once per frame. */
export function useKeyboardInset() {
  const inset = shallowRef(readKeyboardInset())
  if (typeof window === 'undefined') return inset

  let frame = 0
  const measure = () => {
    frame = 0
    inset.value = readKeyboardInset(inset.value)
  }
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(measure)
  }

  const controller = new AbortController()
  const { signal } = controller
  virtualKeyboard()?.addEventListener('geometrychange', schedule, { signal })
  window.visualViewport?.addEventListener('resize', schedule, { signal })
  window.visualViewport?.addEventListener('scroll', schedule, { signal })

  if (getCurrentScope()) {
    onScopeDispose(() => {
      controller.abort()
      cancelAnimationFrame(frame)
    })
  }
  return inset
}
