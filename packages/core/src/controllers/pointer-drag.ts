import { getCurrentScope, onScopeDispose, shallowRef, toValue, watch, type MaybeRefOrGetter } from '../reactivity'
import { directionLock, LOCK_THRESHOLD, project, VelocityTracker, type DragAxis, type Point } from './gesture'

// Pointer drags with the details that make them feel direct: the drag waits for a 10 px
// direction lock (so taps and cross-axis scrolls pass through), captures the pointer, ignores
// extra touch points, follows 1:1 from the grab point and hands the release velocity on.

export interface DragInfo {
  /** The axis the drag locked to. */
  axis: DragAxis
  /** Movement since the pointer went down (px). */
  dx: number
  dy: number
  /** Current pointer position in client coordinates. */
  x: number
  y: number
  event: PointerEvent
}

export interface DragEndInfo extends DragInfo {
  /** Release velocity in px/ms. */
  velocity: Point
  /** How far momentum would carry the release (px), from Apple's projection with d = 0.998. */
  projection: Point
  /** True when the browser took the pointer over (`pointercancel`), capture was lost, or `cancel()` ran. */
  canceled: boolean
}

export interface PointerDragOptions {
  /** Only start drags along this axis; the other axis is left to native scrolling. Default `both`. */
  axis?: DragAxis | 'both'
  /** Decide which pointers may start a drag. Defaults to mouse only when `scroll` is set, since touch scrolls natively. */
  filter?: (event: PointerEvent) => boolean
  /** Movement (px) before the drag starts and locks its axis. Default 10. */
  threshold?: number
  /**
   * A scroller to drag 1:1 (mouse drag of a scroll-snap surface): its `scrollLeft`/`scrollTop`
   * follow the pointer. Turn snapping off while dragging, for example through a `dragging` state.
   * Its offset is read when the drag locks, not at the press, so a scroll still gliding under the
   * press is picked up where it is.
   */
  scroll?: MaybeRefOrGetter<Element | null | undefined>
  onStart?: (info: DragInfo) => void
  onMove?: (info: DragInfo) => void
  onEnd?: (info: DragEndInfo) => void
}

interface Session {
  el: HTMLElement
  pointerId: number
  startX: number
  startY: number
  axis: DragAxis | null
  scroller: Element | null
  /** The scroller's offset when the drag locked (set at the lock). */
  startLeft: number
  startTop: number
  last: PointerEvent
  controller: AbortController
}

const EDITABLE = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])'

const prevent = (event: Event) => event.preventDefault()

export function usePointerDrag(target: MaybeRefOrGetter<HTMLElement | null | undefined>, options: PointerDragOptions = {}) {
  const { axis = 'both', threshold = LOCK_THRESHOLD, onStart, onMove, onEnd } = options
  const filter = options.filter ?? (options.scroll ? (event: PointerEvent) => event.pointerType === 'mouse' : undefined)
  const dragging = shallowRef(false)
  const tracker = new VelocityTracker()
  let session: Session | null = null

  const info = (s: Session, event: PointerEvent) => ({
    axis: s.axis ?? 'y',
    dx: event.clientX - s.startX,
    dy: event.clientY - s.startY,
    x: event.clientX,
    y: event.clientY,
    event,
  })

  /** Ends the session without callbacks: a tap, a cross-axis scroll, or teardown. */
  function release(s: Session) {
    session = null
    s.controller.abort()
    if (s.el.hasPointerCapture?.(s.pointerId)) s.el.releasePointerCapture(s.pointerId)
    dragging.value = false
  }

  /** Blocks the click that follows a drag, so dragging across a link or button doesn't activate it. */
  function suppressClick(el: HTMLElement) {
    const block = (event: Event) => {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
    el.addEventListener('click', block, { capture: true, once: true })
    setTimeout(() => el.removeEventListener('click', block, { capture: true }))
  }

  function finish(s: Session, event: PointerEvent, canceled: boolean) {
    const velocity = canceled ? { x: 0, y: 0 } : tracker.velocity(event.timeStamp)
    const detail = {
      // A cancel may carry no coordinates: report the last known position instead.
      ...info(s, canceled ? s.last : event),
      velocity,
      projection: { x: project(velocity.x * 1000), y: project(velocity.y * 1000) },
      canceled,
    }
    release(s)
    if (!canceled) suppressClick(s.el)
    onEnd?.(detail)
  }

  function start(s: Session, event: PointerEvent) {
    try {
      s.el.setPointerCapture(s.pointerId)
    } catch {
      // The pointer is already gone (or synthetic); keep tracking through the window listeners.
    }
    const selection = s.el.ownerDocument.getSelection()
    if (selection?.anchorNode && s.el.contains(selection.anchorNode)) selection.removeAllRanges()
    dragging.value = true
    onStart?.(info(s, event))
  }

  function onPointerMove(event: PointerEvent) {
    const s = session
    if (!s || event.pointerId !== s.pointerId) return
    s.last = event
    const dx = event.clientX - s.startX
    const dy = event.clientY - s.startY
    if (!s.axis) {
      const locked = directionLock(dx, dy, threshold)
      if (!locked) return
      // The gesture belongs to the other axis (usually native scrolling): let it go.
      if (axis !== 'both' && locked !== axis) return release(s)
      s.axis = locked
      // Read at the lock, not at the press: a scroll that was still gliding (momentum, a smooth
      // scroll, snapping) has moved on since, and the press-time offset would throw the row back.
      // The offsets count from the grab point, so the lock itself keeps the 1:1 catch-up.
      if (s.scroller) {
        s.startLeft = s.scroller.scrollLeft
        s.startTop = s.scroller.scrollTop
      }
      start(s, event)
    }
    const samples = typeof event.getCoalescedEvents === 'function' ? event.getCoalescedEvents() : []
    for (const sample of samples.length ? samples : [event]) tracker.add(sample.clientX, sample.clientY, sample.timeStamp)
    if (s.scroller) {
      if (s.axis === 'x' || axis === 'both') s.scroller.scrollLeft = s.startLeft - dx
      if (s.axis === 'y' || axis === 'both') s.scroller.scrollTop = s.startTop - dy
    }
    onMove?.(info(s, event))
  }

  function onPointerEnd(event: PointerEvent) {
    const s = session
    if (!s || event.pointerId !== s.pointerId) return
    if (s.axis) finish(s, event, event.type !== 'pointerup')
    else release(s)
  }

  function onPointerDown(event: PointerEvent) {
    // One pointer at a time: a second finger mid-drag must not make the element jump.
    if (session || !event.isPrimary || event.button !== 0) return
    if (filter && !filter(event)) return
    const el = event.currentTarget as HTMLElement // explicit: the listener is only bound to HTMLElements
    const scroller = toValue(options.scroll) ?? null
    const controller = new AbortController()
    const { signal } = controller
    const s: Session = {
      el,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      axis: null,
      scroller,
      startLeft: 0,
      startTop: 0,
      last: event,
      controller,
    }
    session = s
    tracker.reset()
    tracker.add(event.clientX, event.clientY, event.timeStamp)
    const view = el.ownerDocument.defaultView ?? window
    view.addEventListener('pointermove', onPointerMove, { capture: true, signal })
    view.addEventListener('pointerup', onPointerEnd, { capture: true, signal })
    view.addEventListener('pointercancel', onPointerEnd, { capture: true, signal })
    // Only the surface's own capture counts. lostpointercapture bubbles (and crosses shadow
    // roots, retargeted to their host): a touch is captured implicitly by the element under the
    // finger, and moving the capture to the surface at the lock makes that descendant lose it on
    // the next move, which is not a cancel.
    el.addEventListener(
      'lostpointercapture',
      (lost) => {
        if (lost.composedPath()[0] !== s.el) return
        if (session === s && s.axis && lost.pointerId === s.pointerId) finish(s, s.last, true)
      },
      { signal },
    )
    // While a mouse is down on the surface: no native drag-and-drop of images and links,
    // and no text selection unless the press started in an editable field.
    el.addEventListener('dragstart', prevent, { signal })
    const pressed = event.target instanceof Element ? event.target : null
    if (event.pointerType === 'mouse' && !pressed?.closest(EDITABLE)) view.addEventListener('selectstart', prevent, { capture: true, signal })
  }

  /** Cancels the drag in progress: `onEnd` runs with `canceled: true`. */
  function cancel() {
    const s = session
    if (!s) return
    if (s.axis) finish(s, s.last, true)
    else release(s)
  }

  const stop = watch(
    () => toValue(target),
    (el, _, onCleanup) => {
      if (!el) return
      el.addEventListener('pointerdown', onPointerDown)
      onCleanup(() => {
        el.removeEventListener('pointerdown', onPointerDown)
        if (session?.el === el) release(session)
      })
    },
    { immediate: true },
  )

  if (getCurrentScope()) onScopeDispose(stop)

  return { dragging, cancel, stop }
}
