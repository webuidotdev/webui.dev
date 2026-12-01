import { onScopeDispose, readonly, ref, toValue, watch, type MaybeRefOrGetter } from '../reactivity'
export interface LongPressOptions {
  /** Milliseconds the finger or pen must rest. Default `500`. */
  delay?: MaybeRefOrGetter<number | undefined>
  /** Pixels the pointer may drift before the press becomes a scroll or drag. Default `10`. */
  tolerance?: MaybeRefOrGetter<number | undefined>
  /** Called once the press has lasted `delay`, with the `pointerdown` that started it (for its position). */
  onLongPress: (event: PointerEvent) => void
  /**
   * Follow-up clicks that are not swallowed after a long press, for example on a menu that opened
   * inside the pressed element and whose items get a synthetic `click()`.
   */
  ignore?: (node: Node, click: MouseEvent) => boolean
}

export interface LongPressCoreOptions {
  /** Milliseconds the finger or pen must rest. Default `500`. */
  delay?: () => number | undefined
  /** Pixels the pointer may drift before the press becomes a scroll or drag. Default `10`. */
  tolerance?: () => number | undefined
  /** Whether a press may start: return `false` to leave it alone. Mouse and extra fingers never start one. */
  filter?: (event: PointerEvent) => boolean
  /** Called when a press starts (the finger is down, the timer runs). */
  onStart?: (event: PointerEvent) => void
  /** Called once the press has lasted `delay`, with the `pointerdown` that started it. */
  onLongPress: (event: PointerEvent) => void
  /** Called when the press is over: canceled, or the click window after a fired press has passed. */
  onEnd?: () => void
  /**
   * Clicks this accepts are not swallowed, for example a script's `click()` on a menu item
   * (`!click.isTrusted`). Clicks outside the target are always left alone.
   */
  ignore?: (node: Node, click: MouseEvent) => boolean
  /**
   * Prevent the native `contextmenu` (Android) and text selection while pressing and after firing.
   * Default `true`. Turn it off when the caller handles them itself.
   */
  preventNative?: boolean
  /** Listen in the capture phase (for a document-wide press). Default `false`. */
  capture?: boolean
}

export interface LongPress {
  /** The `pointerdown` of the press in progress or of the fired press still held, else `null`. */
  readonly press: () => PointerEvent | null
  /** Whether the current press has fired. */
  readonly fired: () => boolean
  /** Fires the press in progress now (Android sends `contextmenu` at its own long-press time). */
  fire(): void
  /** Cancels the press in progress and stops swallowing. */
  cancel(): void
  /** Removes the listeners. */
  stop(): void
}

/** How long after the finger lifts the follow-up `click` is still swallowed. */
const CLICK_WINDOW = 600

/**
 * Touch and pen long-press on any event target (an element, or a document for presses anywhere),
 * without Vue: elements can run it from their class, before their behavior loads.
 *
 * - Mouse presses are ignored (they have `contextmenu` and hover). A second finger, moving further
 *   than `tolerance`, lifting early or the browser taking over the gesture (`pointercancel`) cancels.
 * - The `click` that follows the release of a fired press is swallowed once (capture on the window,
 *   before any other listener), unless it lands on a node `ignore` accepts.
 */
export function createLongPress(target: EventTarget, options: LongPressCoreOptions): LongPress {
  let start: PointerEvent | null = null
  let timer = 0
  let release = 0
  let fired = false
  // explicit: armed only between a long press and its click
  let swallowClicks: AbortController | undefined
  const listeners = new AbortController()
  const { signal } = listeners
  const capture = options.capture ?? false

  const inside = (node: Node) => (target instanceof Node ? target.contains(node) : true)

  const stopSwallowing = () => {
    swallowClicks?.abort()
    swallowClicks = undefined
  }

  /** Ends the press: timers, swallowing and state. */
  const end = () => {
    const active = start !== null || fired
    window.clearTimeout(timer)
    window.clearTimeout(release)
    stopSwallowing()
    start = null
    fired = false
    if (active) options.onEnd?.()
  }

  const fire = () => {
    const press = start
    if (!press || fired) return
    window.clearTimeout(timer)
    fired = true
    swallowClicks = new AbortController()
    window.addEventListener(
      'click',
      (click) => {
        const node = click.composedPath()[0] ?? click.target
        if (!(node instanceof Node) || !inside(node) || options.ignore?.(node, click)) return
        click.preventDefault()
        click.stopImmediatePropagation()
        stopSwallowing()
      },
      { capture: true, signal: swallowClicks.signal },
    )
    options.onLongPress(press)
  }

  const onPointerdown = (event: PointerEvent) => {
    end()
    // Mouse users have right click; extra fingers mean pinch or scroll.
    if (event.pointerType === 'mouse' || !event.isPrimary || event.button > 0) return
    if (options.filter && !options.filter(event)) return
    start = event
    timer = window.setTimeout(fire, options.delay?.() ?? 500)
    options.onStart?.(event)
  }

  const onPointermove = (event: PointerEvent) => {
    if (!start || fired || event.pointerId !== start.pointerId) return
    const distance = Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY)
    if (distance > (options.tolerance?.() ?? 10)) end()
  }

  const onPointerEnd = (event: PointerEvent) => {
    if (!start || event.pointerId !== start.pointerId) return
    if (!fired) return end()
    // Keep swallowing only for the click that belongs to this release.
    window.clearTimeout(release)
    release = window.setTimeout(end, CLICK_WINDOW)
  }

  const onNativeGesture = (event: Event) => {
    if (start !== null) event.preventDefault()
  }

  const passive = { capture, passive: true, signal }
  target.addEventListener('pointerdown', onPointerdown as EventListener, { capture, signal })
  target.addEventListener('pointermove', onPointermove as EventListener, passive)
  target.addEventListener('pointerup', onPointerEnd as EventListener, { capture, signal })
  target.addEventListener('pointercancel', onPointerEnd as EventListener, { capture, signal })
  if (options.preventNative ?? true) {
    target.addEventListener('contextmenu', onNativeGesture, { capture, signal })
    target.addEventListener('selectstart', onNativeGesture, { capture, signal })
  }

  return {
    press: () => start,
    fired: () => fired,
    fire,
    cancel: end,
    stop: () => {
      listeners.abort()
      end()
    },
  }
}

/**
 * Touch and pen long-press, for context menus and previews on devices without hover or right click.
 *
 * - Mouse presses are ignored (they have `contextmenu` and hover). A second finger, moving further than
 *   `tolerance`, lifting early or the browser taking over the gesture (`pointercancel`) cancels.
 * - While pressing and after firing, the native `contextmenu` (Android) and text selection are
 *   prevented, and the `click` that follows the release is swallowed so the pressed control does not
 *   also activate (except on nodes `ignore` accepts). The iOS link callout can only be turned off in
 *   CSS (`-webkit-touch-callout: none`, set by mechanics or skins).
 * - `createLongPress()` is the same without Vue, for code that runs before a behavior mounts.
 *
 * @returns `pressing`: true from the touch until the long press fires or is cancelled.
 */
export function useLongPress(el: MaybeRefOrGetter<Element | null | undefined>, options: LongPressOptions) {
  const pressing = ref(false)

  watch(
    () => toValue(el),
    (node, _, onCleanup) => {
      if (!node) return
      const press = createLongPress(node, {
        delay: () => toValue(options.delay),
        tolerance: () => toValue(options.tolerance),
        ignore: options.ignore,
        onStart: () => (pressing.value = true),
        onLongPress: (event) => {
          pressing.value = false
          options.onLongPress(event)
        },
        onEnd: () => (pressing.value = false),
      })
      onCleanup(() => press.stop())
    },
    { immediate: true },
  )

  onScopeDispose(() => (pressing.value = false), true)

  return { pressing: readonly(pressing) }
}

/**
 * Keeps the release of the press that opened a popover from light-dismissing it. Per the HTML
 * spec, a popover shown while a pointer is down (a long press, or a right-button press on macOS
 * and Linux) is light-dismissed on that pointer's `pointerup`: the `pointerdown` came before any
 * popover was open. Capturing the pointer on the popover makes the release land inside it.
 * Returns a function that releases the capture (it also ends with the pointer).
 */
export function capturePress(popover: Element, pointerId: number | null | undefined) {
  if (pointerId === null || pointerId === undefined) return () => {}
  try {
    popover.setPointerCapture(pointerId)
  } catch {
    // The pointer is gone already (lifted, or a dispatched event).
    return () => {}
  }
  return () => {
    try {
      if (popover.hasPointerCapture(pointerId)) popover.releasePointerCapture(pointerId)
    } catch {
      // Already released.
    }
  }
}
