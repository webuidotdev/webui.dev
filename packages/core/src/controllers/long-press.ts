import { onScopeDispose, readonly, ref, toValue, watch, type MaybeRefOrGetter } from 'vue'

export interface LongPressOptions {
  /** Milliseconds the finger or pen must rest. Default `500`. */
  delay?: MaybeRefOrGetter<number | undefined>
  /** Pixels the pointer may drift before the press becomes a scroll or drag. Default `10`. */
  tolerance?: MaybeRefOrGetter<number | undefined>
  /** Called once the press has lasted `delay`, with the `pointerdown` that started it (for its position). */
  onLongPress: (event: PointerEvent) => void
}

/** How long after the finger lifts the follow-up `click` is still swallowed. */
const CLICK_WINDOW = 600

/**
 * Touch and pen long-press, for context menus and previews on devices without hover or right click.
 *
 * - Mouse presses are ignored (they have `contextmenu` and hover). A second finger, moving further than
 *   `tolerance`, lifting early or the browser taking over the gesture (`pointercancel`) cancels.
 * - While pressing and after firing, the native `contextmenu` (Android) and text selection are
 *   prevented, and the `click` that follows the release is swallowed so the pressed control does not
 *   also activate. The iOS link callout can only be turned off in CSS (`-webkit-touch-callout: none`,
 *   set by mechanics or skins).
 *
 * @returns `pressing`: true from the touch until the long press fires or is cancelled.
 */
export function useLongPress(el: MaybeRefOrGetter<Element | null | undefined>, options: LongPressOptions) {
  const pressing = ref(false)
  // explicit: no press yet
  let start: PointerEvent | null = null
  let timer = 0
  let fired = false
  // explicit: armed only between a long press and its click
  let swallowClicks: AbortController | undefined

  const cancel = () => {
    window.clearTimeout(timer)
    pressing.value = false
    start = null
  }

  const stopSwallowing = () => {
    swallowClicks?.abort()
    swallowClicks = undefined
    fired = false
  }

  const onPointerdown = (event: PointerEvent) => {
    stopSwallowing()
    cancel()
    // Mouse users have right click; extra fingers mean pinch or scroll.
    if (event.pointerType === 'mouse' || !event.isPrimary) return
    start = event
    pressing.value = true
    timer = window.setTimeout(() => {
      const press = start
      if (!press) return
      pressing.value = false
      fired = true
      swallowClicks = new AbortController()
      // Capture on window runs before any other click listener, so nothing else sees the click.
      window.addEventListener(
        'click',
        (click) => {
          if (!(click.target instanceof Node) || !toValue(el)?.contains(click.target)) return
          click.preventDefault()
          click.stopImmediatePropagation()
          stopSwallowing()
        },
        { capture: true, signal: swallowClicks.signal },
      )
      options.onLongPress(press)
    }, toValue(options.delay) ?? 500)
  }

  const onPointermove = (event: PointerEvent) => {
    if (!start || event.pointerId !== start.pointerId) return
    const distance = Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY)
    if (distance > (toValue(options.tolerance) ?? 10)) cancel()
  }

  const onPointerEnd = (event: PointerEvent) => {
    if (start && event.pointerId !== start.pointerId) return
    cancel()
    // Keep swallowing only for the click that belongs to this release.
    if (fired) window.setTimeout(stopSwallowing, CLICK_WINDOW)
  }

  const onNativeGesture = (event: Event) => {
    if (pressing.value || fired) event.preventDefault()
  }

  watch(
    () => toValue(el),
    (node, _, onCleanup) => {
      if (!node) return
      const listeners = new AbortController()
      const { signal } = listeners
      node.addEventListener('pointerdown', onPointerdown as EventListener, { signal })
      node.addEventListener('pointermove', onPointermove as EventListener, { signal, passive: true })
      node.addEventListener('pointerup', onPointerEnd as EventListener, { signal })
      node.addEventListener('pointercancel', onPointerEnd as EventListener, { signal })
      node.addEventListener('contextmenu', onNativeGesture, { signal })
      node.addEventListener('selectstart', onNativeGesture, { signal })
      onCleanup(() => {
        listeners.abort()
        cancel()
        stopSwallowing()
      })
    },
    { immediate: true },
  )

  onScopeDispose(() => {
    cancel()
    stopSwallowing()
  }, true)

  return { pressing: readonly(pressing) }
}
