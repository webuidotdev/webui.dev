import { getCurrentScope, onScopeDispose, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { nearest, VelocityTracker } from './gesture'
import { prefersReducedMotion } from './reduced-motion'

// Tracks which snap target a scroll-snap container rests on. Native scroll snapping does the
// physics; this only observes it. When scrolling settles (`scrollend`, or a short debounce where
// it is missing) the nearest target is read from geometry; `scrollsnapchange` (Chromium) reports
// targets directly as well, but Chromium skips it for some programmatic scrolls.

export type SnapAxis = 'block' | 'inline'

export interface SnapEngineOptions {
  /** The snap targets in order, for example the slotted slides or the sheet's detent markers. */
  targets: MaybeRefOrGetter<readonly Element[] | null | undefined>
  /** `block`/`y` (default) or `inline`/`x`. Horizontal writing modes only. */
  axis?: SnapAxis | 'x' | 'y'
  /** Called when the resting target changes after the initial sync. */
  onChange?: (index: number, previous: number) => void
  /** Re-snap to the current target when the scroller or a target resizes (Safari drops the snap position). Default `true`. */
  resnapOnResize?: boolean
}

export interface SnapToOptions {
  /** Jump instead of scrolling smoothly. Always instant under reduced motion. */
  instant?: boolean
}

/** `scrollsnapchange` (CSS Scroll Snap 2) is not in the DOM typings yet. */
interface SnapEvent extends Event {
  readonly snapTargetBlock: Node | null
  readonly snapTargetInline: Node | null
}

const DEBOUNCE = 120

/** A length from computed style: px, or a percentage of `basis`. `auto` counts as 0. */
function length(value: string, basis: number) {
  const number = Number.parseFloat(value)
  if (!Number.isFinite(number)) return 0
  return value.endsWith('%') ? (number / 100) * basis : number
}

export function useSnapEngine(scroller: MaybeRefOrGetter<HTMLElement | null | undefined>, options: SnapEngineOptions) {
  const { targets, onChange, resnapOnResize = true } = options
  const inline = options.axis === 'inline' || options.axis === 'x'
  const index = shallowRef(-1)
  const tracker = new VelocityTracker()
  let scrolling = false
  let lastScroll = 0
  let guard: ReturnType<typeof setTimeout> | undefined

  const list = () => toValue(targets) ?? []
  const current = (el: HTMLElement) => (inline ? el.scrollLeft : el.scrollTop)

  /** The scroller's snapport (client coordinates, minus `scroll-padding`), direction and scroll range. */
  function geometry(el: HTMLElement) {
    const style = getComputedStyle(el)
    const box = el.getBoundingClientRect()
    const rtl = inline && style.direction === 'rtl'
    const left = box.left + el.clientLeft
    const top = box.top + el.clientTop
    const max = inline ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight
    return {
      rtl,
      start: inline ? left + length(style.scrollPaddingLeft, el.clientWidth) : top + length(style.scrollPaddingTop, el.clientHeight),
      end: inline
        ? left + el.clientWidth - length(style.scrollPaddingRight, el.clientWidth)
        : top + el.clientHeight - length(style.scrollPaddingBottom, el.clientHeight),
      // Right-to-left inline scrolling runs from 0 down to -max.
      min: rtl ? -max : 0,
      max: rtl ? 0 : max,
      current: current(el),
    }
  }

  /** The scroll position at which `target` is snapped, following its `scroll-snap-align` and `scroll-margin`. */
  function snapPosition(port: ReturnType<typeof geometry>, target: Element) {
    const rect = target.getBoundingClientRect()
    const style = getComputedStyle(target)
    const start = inline ? rect.left - length(style.scrollMarginLeft, 0) : rect.top - length(style.scrollMarginTop, 0)
    const end = inline ? rect.right + length(style.scrollMarginRight, 0) : rect.bottom + length(style.scrollMarginBottom, 0)
    const [blockAlign = 'none', inlineAlign = blockAlign] = style.scrollSnapAlign.split(/\s+/)
    const align = inline ? inlineAlign : blockAlign
    let delta: number
    if (align === 'center') delta = (start + end) / 2 - (port.start + port.end) / 2
    // In a right-to-left inline axis, `start` is the right edge.
    else if ((align === 'end') !== port.rtl) delta = end - port.end
    else delta = start - port.start
    return Math.min(Math.max(port.current + delta, port.min), port.max)
  }

  function positions() {
    const el = toValue(scroller)
    if (!el) return []
    const port = geometry(el)
    return list().map((target) => snapPosition(port, target))
  }

  /** Index of the target that rests closest to `position` (a scroll offset along the axis). */
  function indexAt(position: number) {
    return nearest(positions(), position)
  }

  function commit(next: number) {
    const previous = index.value
    if (next === previous) return
    index.value = next
    if (previous >= 0 && next >= 0) onChange?.(next, previous)
  }

  /**
   * Reads the resting target from the current scroll position. The current target stays when it
   * still rests there: at the end of the scroll range several targets can share one position.
   */
  function sync() {
    const el = toValue(scroller)
    if (!el) return index.value
    const points = positions()
    const position = current(el)
    const kept = points[index.value]
    commit(kept !== undefined && Math.abs(kept - position) < 1 ? index.value : nearest(points, position))
    return index.value
  }

  /** Scrolls to target `i`. Returns the clamped index, or -1 when there is nothing to snap to. */
  function snapTo(i: number, { instant = false }: SnapToOptions = {}) {
    const el = toValue(scroller)
    const items = list()
    if (!el || !items.length) return -1
    const next = Math.min(Math.max(Math.round(i), 0), items.length - 1)
    const target = items[next]
    if (!target) return -1
    const position = snapPosition(geometry(el), target)
    const behavior: ScrollBehavior = instant || prefersReducedMotion() ? 'instant' : 'smooth'
    const moved = Math.abs(position - current(el)) >= 1
    if (moved) el.scrollTo(inline ? { left: position, behavior } : { top: position, behavior })
    if (!moved || behavior === 'instant') {
      commit(next)
      return next
    }
    // A smooth scroll reports its target when it settles. Until then a resize must not re-snap
    // to the old target (a sheet resizes while it scrolls open); give up if it never starts.
    scrolling = true
    lastScroll = 0
    clearTimeout(guard)
    guard = setTimeout(() => {
      if (!lastScroll) scrolling = false
    }, 300)
    return next
  }

  /** Scroll velocity along the axis in px/ms, from the last ~100 ms of scroll events. */
  function velocity() {
    const { x, y } = tracker.velocity(performance.now())
    return inline ? x : y
  }

  let frame = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  function resnap() {
    frame = 0
    const el = toValue(scroller)
    if (!el || scrolling) return
    const target = list()[index.value]
    if (!resnapOnResize || !target) {
      sync()
      return
    }
    const position = snapPosition(geometry(el), target)
    if (Math.abs(position - current(el)) >= 1) el.scrollTo(inline ? { left: position, behavior: 'instant' } : { top: position, behavior: 'instant' })
  }

  const scheduleResnap = () => {
    if (!frame) frame = requestAnimationFrame(resnap)
  }

  const settle = () => {
    scrolling = false
    sync()
  }

  const stop = watch(
    [() => toValue(scroller), list],
    ([el, items], _, onCleanup) => {
      if (!el) return
      const controller = new AbortController()
      const { signal } = controller
      const scrollEnd = 'onscrollend' in window

      el.addEventListener(
        'scroll',
        (event) => {
          scrolling = true
          lastScroll = event.timeStamp
          tracker.add(el.scrollLeft, el.scrollTop, event.timeStamp)
          if (scrollEnd) return
          clearTimeout(timer)
          timer = setTimeout(settle, DEBOUNCE)
        },
        { passive: true, signal },
      )
      if (scrollEnd) el.addEventListener('scrollend', settle, { signal })
      if ('onscrollsnapchange' in el) {
        el.addEventListener(
          'scrollsnapchange',
          (event) => {
            const { snapTargetBlock, snapTargetInline } = event as SnapEvent
            const target = inline ? snapTargetInline : snapTargetBlock
            const snapTargets = list()
            const found = target ? snapTargets.findIndex((item) => item === target || item.contains(target)) : -1
            const item = snapTargets[found]
            // Trust the reported target only when it rests at the current position (events can be stale).
            if (item && Math.abs(snapPosition(geometry(el), item) - current(el)) < 1) commit(found)
            else sync()
          },
          { signal },
        )
      }

      const observer = new ResizeObserver(scheduleResnap)
      observer.observe(el)
      for (const item of items) observer.observe(item)
      if (document.readyState !== 'complete') window.addEventListener('load', scheduleResnap, { once: true, signal })

      sync()
      onCleanup(() => {
        controller.abort()
        observer.disconnect()
        cancelAnimationFrame(frame)
        frame = 0
        clearTimeout(timer)
        clearTimeout(guard)
      })
    },
    { immediate: true },
  )

  if (getCurrentScope()) onScopeDispose(stop)

  return { index, snapTo, sync, indexAt, positions, velocity, stop }
}
