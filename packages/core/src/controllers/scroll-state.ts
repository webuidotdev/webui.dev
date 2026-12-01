import { computed, getCurrentScope, onScopeDispose, shallowRef, toValue, watch, type MaybeRefOrGetter } from '../reactivity'
// Edge and direction state for a scroller: the fallback for `scroll-state()` container queries.
// Edges come from IntersectionObserver sentinels (zero-size nodes at the start and end of the
// scrolled content, usually in the element's shadow root), or from geometry for scrollers that lay
// out their own children (a grid or flex row would turn in-flow sentinels into tracks). The
// direction comes from a passive scroll listener read once per frame, with hysteresis so jitter
// never flips it.

export type ScrollDirection = 'up' | 'down' | 'left' | 'right' | 'none'

export interface ScrollStateOptions {
  /** Sentinel at the start of the scrolled content. Intersecting means scrolled to the start. */
  start?: MaybeRefOrGetter<Element | null | undefined>
  /** Sentinel at the end of the scrolled content. Intersecting means scrolled to the end. */
  end?: MaybeRefOrGetter<Element | null | undefined>
  /** `block` (default) reports `up`/`down`; `inline` reports `left`/`right`. A ref or getter is followed. */
  axis?: MaybeRefOrGetter<'block' | 'inline' | undefined>
  /**
   * `sentinels` (default) reads the edges from `start` and `end` where given. `geometry` reads
   * them from the scroll offset on scroll (once a frame), `scrollend` and resize, for scrollers
   * whose layout would move in-flow sentinels.
   */
  edges?: 'sentinels' | 'geometry'
  /** Travel (px) in a new direction before `direction` flips. Default 8. */
  threshold?: number
  /** Passed to the IntersectionObserver, for example to report an edge a little early. */
  rootMargin?: string
  /**
   * Quiet time (ms) after the last scroll event that ends `scrolling` when `scrollend` doesn't
   * come: browsers fire a lone `scroll` without `scrollend` when layout clamps the offset. While a
   * finger or a mouse button holds the scroller it waits. Default 300 (150 without `scrollend`).
   */
  idle?: number
}

/** True for the element that scrolls the viewport. */
function isViewportScroller(el: Element) {
  const doc = el.ownerDocument
  return el === doc.scrollingElement || el === doc.documentElement || el === doc.body
}

export function useScrollState(scroller: MaybeRefOrGetter<HTMLElement | null | undefined>, options: ScrollStateOptions = {}) {
  const { threshold = 8, rootMargin = '0px' } = options
  const atStart = shallowRef(true)
  const atEnd = shallowRef(true)
  const overflow = computed(() => !(atStart.value && atEnd.value))
  const direction = shallowRef<ScrollDirection>('none')
  const scrolling = shallowRef(false)

  const stop = watch(
    [
      () => toValue(scroller),
      () => toValue(options.start),
      () => toValue(options.end),
      () => toValue(options.axis) ?? 'block',
      () => options.edges ?? 'sentinels',
    ],
    ([el, start, end, axis, mode], _, onCleanup) => {
      if (!el) return
      const inline = axis === 'inline'
      const controller = new AbortController()
      const { signal } = controller
      const viewport = isViewportScroller(el)
      const source: EventTarget = viewport ? (el.ownerDocument.defaultView ?? window) : el
      const scrollEnd = 'onscrollend' in window
      const idle = options.idle ?? (scrollEnd ? 300 : 150)
      const sentinels = mode === 'sentinels'
      /** Right to left matters on the inline axis only. Read again whenever a scroll starts. */
      let rtl = inline && getComputedStyle(el).direction === 'rtl'
      const forward = (): ScrollDirection => (inline ? (rtl ? 'left' : 'right') : 'down')
      const back = (): ScrollDirection => (inline ? (rtl ? 'right' : 'left') : 'up')

      const range = () => Math.max(0, inline ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight)
      /**
       * Distance scrolled from the start edge, clamped to the scroll range: right-to-left inline
       * scrolling runs from 0 down to -range, and elastic overscroll can briefly leave the range.
       */
      const offset = () => {
        const raw = inline ? el.scrollLeft : el.scrollTop
        return Math.min(Math.max(rtl ? -raw : raw, 0), range())
      }
      const edges = { start: sentinels && !!start, end: sentinels && !!end }
      /** Edge state straight from geometry: the initial state, and the edges without sentinels. */
      const measure = (all = false) => {
        const value = offset()
        if (all || !edges.start) atStart.value = value <= 1
        if (all || !edges.end) atEnd.value = value >= range() - 1
      }

      let anchor = offset()
      let frame = 0
      let timer: ReturnType<typeof setTimeout> | undefined
      let holding = false
      measure(true)

      let observer: IntersectionObserver | undefined
      if (edges.start || edges.end) {
        observer = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              // A root that isn't rendered reports nothing useful.
              if (!entry.rootBounds) continue
              if (entry.target === start) atStart.value = entry.isIntersecting
              if (entry.target === end) atEnd.value = entry.isIntersecting
            }
          },
          { root: viewport ? el.ownerDocument : el, rootMargin, threshold: 0 },
        )
        if (edges.start && start) observer.observe(start)
        if (edges.end && end) observer.observe(end)
      }

      let resize: ResizeObserver | undefined
      if (!edges.start || !edges.end) {
        // Without sentinels, sizes change the edges without a scroll (content arriving, a resize).
        resize = new ResizeObserver(() => measure())
        resize.observe(el)
        for (const child of el.children) resize.observe(child)
      }

      const read = () => {
        frame = 0
        const value = offset()
        measure()
        // The anchor follows the scroll while the direction holds, so a flip needs `threshold` px of travel back.
        const delta = value - anchor
        const continuing = (direction.value === forward() && delta > 0) || (direction.value === back() && delta < 0)
        if (continuing) anchor = value
        else if (delta >= threshold) {
          direction.value = forward()
          anchor = value
        } else if (delta <= -threshold) {
          direction.value = back()
          anchor = value
        }
      }

      const settle = () => {
        clearTimeout(timer)
        // A finger or a mouse button still holds the scroller: it may move again.
        if (holding) timer = setTimeout(settle, idle)
        else scrolling.value = false
      }

      source.addEventListener(
        'scroll',
        () => {
          if (!scrolling.value) {
            // The writing direction can change between scrolls (a `dir` switch).
            // The anchor is a distance from the start edge, whichever side that is now.
            rtl = inline && getComputedStyle(el).direction === 'rtl'
          }
          scrolling.value = true
          if (!frame) frame = requestAnimationFrame(read)
          clearTimeout(timer)
          timer = setTimeout(settle, idle)
        },
        { passive: true, signal },
      )
      if (scrollEnd) {
        source.addEventListener(
          'scrollend',
          () => {
            clearTimeout(timer)
            scrolling.value = false
            measure()
          },
          { signal },
        )
      }

      // Presses on the scroller: a scroll can't count as over while it is held.
      const release = () => {
        holding = false
      }
      const target: EventTarget = viewport ? el.ownerDocument : el
      target.addEventListener(
        'pointerdown',
        (event) => {
          if ((event as PointerEvent).pointerType === 'mouse' && (event as PointerEvent).button !== 0) return
          holding = true
        },
        { passive: true, signal },
      )
      target.addEventListener('touchstart', () => (holding = true), { passive: true, signal })
      for (const type of ['pointerup', 'pointercancel', 'touchend', 'touchcancel'] as const) {
        addEventListener(
          type,
          (event) => {
            if (type.startsWith('touch') && ((event as TouchEvent).touches?.length ?? 0) > 0) return
            release()
          },
          { passive: true, signal },
        )
      }

      onCleanup(() => {
        controller.abort()
        observer?.disconnect()
        resize?.disconnect()
        cancelAnimationFrame(frame)
        clearTimeout(timer)
      })
    },
    { immediate: true },
  )

  if (getCurrentScope()) onScopeDispose(stop)

  return { atStart, atEnd, overflow, direction, scrolling, stop }
}
