import { computed, getCurrentScope, onScopeDispose, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'

// Edge and direction state for a scroller: the fallback for `scroll-state()` container queries.
// Edges come from IntersectionObserver sentinels (zero-size nodes at the start and end of the
// scrolled content, usually in the element's shadow root); the direction comes from a passive
// scroll listener read once per frame, with hysteresis so jitter never flips it.

export type ScrollDirection = 'up' | 'down' | 'left' | 'right' | 'none'

export interface ScrollStateOptions {
  /** Sentinel at the start of the scrolled content. Intersecting means scrolled to the start. */
  start?: MaybeRefOrGetter<Element | null | undefined>
  /** Sentinel at the end of the scrolled content. Intersecting means scrolled to the end. */
  end?: MaybeRefOrGetter<Element | null | undefined>
  /** `block` (default) reports `up`/`down`; `inline` reports `left`/`right`. */
  axis?: 'block' | 'inline'
  /** Travel (px) in a new direction before `direction` flips. Default 8. */
  threshold?: number
  /** Passed to the IntersectionObserver, for example to report an edge a little early. */
  rootMargin?: string
}

const DEBOUNCE = 150

/** True for the element that scrolls the viewport. */
function isViewportScroller(el: Element) {
  const doc = el.ownerDocument
  return el === doc.scrollingElement || el === doc.documentElement || el === doc.body
}

export function useScrollState(scroller: MaybeRefOrGetter<HTMLElement | null | undefined>, options: ScrollStateOptions = {}) {
  const { axis = 'block', threshold = 8, rootMargin = '0px' } = options
  const inline = axis === 'inline'
  const atStart = shallowRef(true)
  const atEnd = shallowRef(true)
  const overflow = computed(() => !(atStart.value && atEnd.value))
  const direction = shallowRef<ScrollDirection>('none')
  const scrolling = shallowRef(false)

  const range = (el: Element) => (inline ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight)

  /**
   * Distance scrolled from the start edge, clamped to the scroll range: right-to-left inline
   * scrolling runs from 0 down to -range, and elastic overscroll can briefly leave the range.
   */
  function offset(el: Element, rtl: boolean) {
    const raw = inline ? el.scrollLeft : el.scrollTop
    return Math.min(Math.max(rtl ? -raw : raw, 0), range(el))
  }

  /** Edge state straight from geometry: the initial state, and the fallback without sentinels. */
  function measure(el: Element, rtl: boolean, edges: { start: boolean; end: boolean }) {
    const value = offset(el, rtl)
    if (!edges.start) atStart.value = value <= 1
    if (!edges.end) atEnd.value = value >= range(el) - 1
  }

  const stop = watch(
    [() => toValue(scroller), () => toValue(options.start), () => toValue(options.end)],
    ([el, start, end], _, onCleanup) => {
      if (!el) return
      const controller = new AbortController()
      const { signal } = controller
      const viewport = isViewportScroller(el)
      const source: EventTarget = viewport ? (el.ownerDocument.defaultView ?? window) : el
      const scrollEnd = 'onscrollend' in window
      const rtl = inline && getComputedStyle(el).direction === 'rtl'
      const forward: ScrollDirection = inline ? (rtl ? 'left' : 'right') : 'down'
      const back: ScrollDirection = inline ? (rtl ? 'right' : 'left') : 'up'
      let anchor = offset(el, rtl)
      let frame = 0
      let timer: ReturnType<typeof setTimeout> | undefined

      const edges = { start: !!start, end: !!end }
      measure(el, rtl, { start: false, end: false })

      let observer: IntersectionObserver | undefined
      if (start || end) {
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
        if (start) observer.observe(start)
        if (end) observer.observe(end)
      }

      const read = () => {
        frame = 0
        const value = offset(el, rtl)
        measure(el, rtl, edges)
        // The anchor follows the scroll while the direction holds, so a flip needs `threshold` px of travel back.
        const delta = value - anchor
        const continuing = (direction.value === forward && delta > 0) || (direction.value === back && delta < 0)
        if (continuing) anchor = value
        else if (delta >= threshold) {
          direction.value = forward
          anchor = value
        } else if (delta <= -threshold) {
          direction.value = back
          anchor = value
        }
      }

      const settle = () => {
        scrolling.value = false
      }

      source.addEventListener(
        'scroll',
        () => {
          scrolling.value = true
          if (!frame) frame = requestAnimationFrame(read)
          if (scrollEnd) return
          clearTimeout(timer)
          timer = setTimeout(settle, DEBOUNCE)
        },
        { passive: true, signal },
      )
      if (scrollEnd) source.addEventListener('scrollend', settle, { signal })

      onCleanup(() => {
        controller.abort()
        observer?.disconnect()
        cancelAnimationFrame(frame)
        clearTimeout(timer)
      })
    },
    { immediate: true },
  )

  if (getCurrentScope()) onScopeDispose(stop)

  return { atStart, atEnd, overflow, direction, scrolling, stop }
}
