import { getCurrentScope, onScopeDispose, shallowRef, toValue, watch, type MaybeRefOrGetter } from '../reactivity'
import { nearest, VelocityTracker } from './gesture'
import { prefersReducedMotion } from './reduced-motion'
import { settleSpring, SPRING_DEFAULT, type Settle, type SpringConfig } from './springs'

// Tracks which snap target a scroll-snap container rests on. Native scroll snapping does the
// physics; this only observes it. When scrolling settles (`scrollend`, or a short debounce where
// it is missing) the nearest target is read from geometry; `scrollsnapchange` (Chromium) reports
// targets directly as well, but Chromium skips it for some programmatic scrolls.
//
// Every scroll is attributed to what started it, so a caller can tell a person's swipe from the
// browser re-snapping after a resize or a rotation:
// - `user`: input that can scroll the scroller came first: a finger down, a press (a scrollbar
//   drag), a wheel along the axis, or a scrolling key outside a text field, within 250 ms;
// - `engine`: the engine's own scrolls (`snapTo`, glides, the re-snap after a resize), their
//   echo included (an instant scroll reports its scroll event later);
// - `layout`: anything else: a re-snap the browser does on its own, another script's scroll.

export type SnapAxis = 'block' | 'inline'

/** What moved the scroller. */
export type ScrollSource = 'user' | 'engine' | 'layout'

export interface SnapChangeInfo {
  /** What moved the scroller to the new target. */
  reason: ScrollSource
}

export interface SnapPendingInfo extends SnapChangeInfo {
  /** A finger is still down: the target can change again before the scroller rests. */
  touching: boolean
}

export interface SnapEngineOptions {
  /** The snap targets in order, for example the slotted slides or the sheet's detent markers. */
  targets: MaybeRefOrGetter<readonly Element[] | null | undefined>
  /** `block`/`y` (default) or `inline`/`x`. Horizontal writing modes only. */
  axis?: SnapAxis | 'x' | 'y'
  /** Called when the resting target changes after the initial sync. */
  onChange?: (index: number, previous: number, info: SnapChangeInfo) => void
  /**
   * Called when the target a scroll is heading for changes before it rests (`scrollsnapchanging`,
   * Chromium only), for example to move a tab indicator with a released swipe.
   */
  onPending?: (index: number, info: SnapPendingInfo) => void
  /**
   * Only scrolls that input started (and the engine's own) change the target. A `layout` scroll
   * (the browser re-snapping after a resize or a rotation, content changing size) is undone: the
   * scroller goes back to the current target at once. Default `false`.
   */
  userOnly?: boolean
  /** Re-snap to the current target when the scroller or a target resizes (Safari drops the snap position). Default `true`. */
  resnapOnResize?: boolean
  /**
   * `rendered` (default) measures painted boxes (`getBoundingClientRect`). `layout` reads the
   * `offsetLeft`/`offsetTop` chain, which transforms don't change: use it when effects scale or
   * move targets that are partly in view. Targets outside the scroller's offset chain fall back to
   * their painted box.
   */
  measure?: 'rendered' | 'layout'
  /**
   * Turns scroll snapping off (`false`) and on again (`true`), for glides (`snapTo` with
   * `velocity` or `glide`), usually through a state the mechanics CSS reads. Without it, glides
   * are native smooth scrolls.
   */
  setSnapping?: (on: boolean) => void
}

export interface SnapToOptions {
  /** Jump instead of scrolling smoothly. Always instant under reduced motion. */
  instant?: boolean
  /**
   * Glide on a spring with snapping off (needs `setSnapping`), so the scroll passes targets with
   * `scroll-snap-stop: always`, where Chromium's native smooth scroll would stop.
   */
  glide?: boolean
  /** Start velocity of a glide in px/ms, positive toward larger scroll offsets. Implies `glide`. */
  velocity?: number
  /** The glide's spring. Default `SPRING_DEFAULT`; `SPRING_RELEASE` only after a flick. */
  spring?: SpringConfig
}

/** `scrollsnapchange` and `scrollsnapchanging` (CSS Scroll Snap 2) are not in the DOM typings yet. */
interface SnapEvent extends Event {
  readonly snapTargetBlock: Node | null
  readonly snapTargetInline: Node | null
}

const DEBOUNCE = 120
/** How long after an input a scroll that starts still counts as that person's (ms). */
const INPUT_WINDOW = 250
/** Longest the engine waits for its own smooth scroll to start before it gives up the claim (ms). */
const START_GUARD = 300
/** Longest the engine's own smooth scroll is trusted to reach its target (ms). */
const OWN_LIMIT = 1500

const INLINE_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'Home', 'End'])
const BLOCK_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '])
const EDITABLE = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])'

/** A length from computed style: px, or a percentage of `basis`. `auto` counts as 0. */
function length(value: string, basis: number) {
  const number = Number.parseFloat(value)
  if (!Number.isFinite(number)) return 0
  return value.endsWith('%') ? (number / 100) * basis : number
}

/**
 * Where `target`'s border box starts inside `scroller`'s scrolled content (from its padding
 * edge), from the `offsetLeft`/`offsetTop` chain; null when the chain doesn't pass the scroller.
 */
function layoutStart(target: Element, scroller: HTMLElement, inline: boolean) {
  if (!(target instanceof HTMLElement)) return null
  let total = 0
  for (let node: HTMLElement | null = target; node; ) {
    total += inline ? node.offsetLeft : node.offsetTop
    const parent = node.offsetParent as HTMLElement | null // explicit: offsetParent is typed Element
    if (parent === scroller) return total
    if (parent && scroller.offsetParent === parent && parent.contains(scroller)) {
      // A static scroller isn't an offset parent: both offsets count from the same ancestor, and
      // the target's includes the scroll position, which the content coordinates don't.
      const offset = inline ? scroller.offsetLeft + scroller.clientLeft : scroller.offsetTop + scroller.clientTop
      return total - offset + (inline ? scroller.scrollLeft : scroller.scrollTop)
    }
    if (!parent || !scroller.contains(parent)) return null
    total += inline ? parent.clientLeft : parent.clientTop
    // Scrollers between the target and this one move it: their offsets count.
    total -= inline ? parent.scrollLeft : parent.scrollTop
    node = parent
  }
  return null
}

export function useSnapEngine(scroller: MaybeRefOrGetter<HTMLElement | null | undefined>, options: SnapEngineOptions) {
  const { targets, onChange, onPending, resnapOnResize = true, userOnly = false, setSnapping } = options
  const inline = options.axis === 'inline' || options.axis === 'x'
  const layoutMode = options.measure === 'layout'
  const index = shallowRef(-1)
  const tracker = new VelocityTracker()

  /** A scroll is in progress (from its first event until it settles). */
  let scrolling = false
  /** What moved the scroller in the scroll in progress; null at rest. */
  let source: ScrollSource | null = null
  /** When input that can scroll the scroller last happened. */
  let inputAt = Number.NEGATIVE_INFINITY
  let touching = false
  /** A pointer pressed on the scroller is still down (a mouse drag, a scrollbar drag). */
  let pressing = false
  /** The engine's own smooth scroll or glide in flight: where it goes, and until when it is trusted. */
  let own: { index: number; position: number; until: number; started: boolean } | undefined
  /** Where the engine's last instant scroll landed: its scroll event is an echo. */
  let echo = Number.NaN
  let guard: ReturnType<typeof setTimeout> | undefined
  /** A rest on the way to the engine's own target waits this long for the scroll to carry on. */
  let wait: ReturnType<typeof setTimeout> | undefined
  let glide: Settle | undefined
  let pending = -1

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
    const padStart = inline ? length(style.scrollPaddingLeft, el.clientWidth) : length(style.scrollPaddingTop, el.clientHeight)
    const padEnd = inline ? length(style.scrollPaddingRight, el.clientWidth) : length(style.scrollPaddingBottom, el.clientHeight)
    const size = inline ? el.clientWidth : el.clientHeight
    return {
      el,
      rtl,
      start: (inline ? left : top) + padStart,
      end: (inline ? left : top) + size - padEnd,
      // The same port in layout coordinates: from the padding edge, in the scrolled content.
      layoutStart: padStart,
      layoutEnd: size - padEnd,
      // Right-to-left inline scrolling runs from 0 down to -max.
      min: rtl ? -max : 0,
      max: rtl ? 0 : max,
      current: current(el),
    }
  }

  type Port = ReturnType<typeof geometry>

  /** The scroll position at which `target` is snapped, following its `scroll-snap-align` and `scroll-margin`. */
  function snapPosition(port: Port, target: Element) {
    const style = getComputedStyle(target)
    const marginStart = length(inline ? style.scrollMarginLeft : style.scrollMarginTop, 0)
    const marginEnd = length(inline ? style.scrollMarginRight : style.scrollMarginBottom, 0)
    const [blockAlign = 'none', inlineAlign = blockAlign] = style.scrollSnapAlign.split(/\s+/)
    const align = inline ? inlineAlign : blockAlign
    const laid = layoutMode ? layoutStart(target, port.el, inline) : null
    let start: number
    let end: number
    let portStart: number
    let portEnd: number
    let base: number
    if (laid !== null && target instanceof HTMLElement) {
      // Layout: positions in the scrolled content, where scroll offset `s` shows [s, s + size].
      start = laid - marginStart
      end = laid + (inline ? target.offsetWidth : target.offsetHeight) + marginEnd
      portStart = port.layoutStart
      portEnd = port.layoutEnd
      base = 0
    } else {
      const rect = target.getBoundingClientRect()
      start = (inline ? rect.left : rect.top) - marginStart
      end = (inline ? rect.right : rect.bottom) + marginEnd
      portStart = port.start
      portEnd = port.end
      base = port.current
    }
    let delta: number
    if (align === 'center') delta = (start + end) / 2 - (portStart + portEnd) / 2
    // In a right-to-left inline axis, `start` is the right edge.
    else if ((align === 'end') !== port.rtl) delta = end - portEnd
    else delta = start - portStart
    return Math.min(Math.max(base + delta, port.min), port.max)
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

  function write(el: HTMLElement, position: number, behavior: ScrollBehavior) {
    el.scrollTo(inline ? { left: position, behavior } : { top: position, behavior })
  }

  /** Scrolls instantly, marking the scroll event that follows as the engine's. */
  function jump(el: HTMLElement, position: number) {
    if (Math.abs(position - current(el)) < 1) return
    write(el, position, 'instant')
    echo = current(el)
  }

  function commit(next: number, reason: ScrollSource) {
    const previous = index.value
    if (next === previous) return
    if (userOnly && reason === 'layout' && previous >= 0 && next >= 0 && previous < list().length) {
      // Nobody asked for this target: back to the one the scroller rested on.
      const el = toValue(scroller)
      const target = list()[previous]
      if (el && target) jump(el, snapPosition(geometry(el), target))
      return
    }
    index.value = next
    if (previous >= 0 && next >= 0) onChange?.(next, previous, { reason })
  }

  /** The target resting at the current position; the current one while it still rests there. */
  function resting(el: HTMLElement) {
    const points = positions()
    const position = current(el)
    const kept = points[index.value]
    return kept !== undefined && Math.abs(kept - position) < 1 ? index.value : nearest(points, position)
  }

  /**
   * Reads the resting target from the current scroll position and commits it. The current target
   * stays when it still rests there: at the end of the scroll range several targets can share one
   * position. Called by a caller that moved the scroller itself, the reason defaults to `engine`.
   */
  function sync(reason: ScrollSource = source ?? 'engine') {
    const el = toValue(scroller)
    if (!el) return index.value
    commit(resting(el), reason)
    return index.value
  }

  /** Input that can scroll the scroller: a scroll that starts soon after it is a person's. */
  function input() {
    inputAt = performance.now()
    if (!scrolling) return
    // Input during a scroll takes it over: an engine scroll in flight is no longer the engine's.
    if (own || glide) release()
    source = 'user'
  }

  /** Attributes the scroll in progress, once, when its first event (or snap report) arrives. */
  function claim(el: HTMLElement) {
    const here = current(el)
    if (Math.abs(here - echo) < 1) {
      echo = Number.NaN
      if (!source) source = 'engine'
      return
    }
    echo = Number.NaN
    if (own && !own.started) own.started = true
    if (own || glide) {
      source = 'engine'
      return
    }
    if (source === 'user') return
    if (touching || pressing || performance.now() - inputAt < INPUT_WINDOW) source = 'user'
    else if (!source) source = 'layout'
  }

  /** Ends the engine's claim on a scroll in flight: its glide stops where it is, snapping comes back. */
  function release() {
    own = undefined
    clearTimeout(guard)
    clearTimeout(wait)
    if (!glide) return
    const running = glide
    glide = undefined
    running.stop()
    setSnapping?.(true)
  }

  /** Scrolls to target `i`. Returns the clamped index, or -1 when there is nothing to snap to. */
  function snapTo(i: number, { instant = false, glide: gliding = false, velocity, spring = SPRING_DEFAULT }: SnapToOptions = {}) {
    const el = toValue(scroller)
    const items = list()
    if (!el || !items.length) return -1
    const next = Math.min(Math.max(Math.round(i), 0), items.length - 1)
    const target = items[next]
    if (!target) return -1
    release()
    const position = snapPosition(geometry(el), target)
    const moved = Math.abs(position - current(el)) >= 1
    if (!moved || instant || prefersReducedMotion()) {
      if (moved) jump(el, position)
      commit(next, 'engine')
      return next
    }
    if ((gliding || velocity !== undefined) && setSnapping) {
      // Snapping off first, in this task, or the browser would snap the first write back.
      setSnapping(false)
      source = 'engine'
      scrolling = true
      const run = settleSpring(current(el), position, { velocity: velocity ?? 0, spring }, (value) => write(el, value, 'instant'))
      glide = run
      void run.done.then((arrived) => {
        if (glide !== run) return
        glide = undefined
        setSnapping(true)
        if (arrived) {
          commit(next, 'engine')
          scrolling = false
          source = null
        }
      })
      return next
    }
    write(el, position, 'smooth')
    // A smooth scroll reports its target when it settles. Until then a resize must not re-snap
    // to the old target (a sheet resizes while it scrolls open); give up if it never starts.
    own = { index: next, position, until: performance.now() + OWN_LIMIT, started: false }
    source = 'engine'
    scrolling = true
    clearTimeout(guard)
    guard = setTimeout(() => {
      if (own && !own.started) {
        own = undefined
        scrolling = false
        source = null
      }
    }, START_GUARD)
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
    if (!el || scrolling || own || glide) return
    const target = list()[index.value]
    if (!resnapOnResize || !target) {
      sync('engine')
      return
    }
    jump(el, snapPosition(geometry(el), target))
  }

  const scheduleResnap = () => {
    if (!frame) frame = requestAnimationFrame(resnap)
  }

  /** Scrolling settled: the resting target is read, and the scroll is attributed to what started it. */
  const settle = () => {
    const el = toValue(scroller)
    clearTimeout(wait)
    if (glide) return
    if (own && el && Math.abs(current(el) - own.position) >= 1 && performance.now() < own.until) {
      // A scroll ended on the way to the engine's own target (an instant jump right before the
      // smooth one): wait a moment for the smooth one; if nothing moves, this is where it rests.
      wait = setTimeout(() => {
        own = undefined
        settle()
      }, DEBOUNCE)
      return
    }
    const reason = source ?? 'layout'
    own = undefined
    clearTimeout(guard)
    scrolling = false
    pending = -1
    sync(reason)
    source = null
  }

  const stop = watch(
    [() => toValue(scroller), list],
    ([el, items], _, onCleanup) => {
      if (!el) return
      const controller = new AbortController()
      const { signal } = controller
      const passive = { passive: true, signal }
      const scrollEnd = 'onscrollend' in window

      el.addEventListener(
        'scroll',
        (event) => {
          scrolling = true
          clearTimeout(wait)
          claim(el)
          tracker.add(el.scrollLeft, el.scrollTop, event.timeStamp)
          if (scrollEnd) return
          clearTimeout(timer)
          timer = setTimeout(settle, DEBOUNCE)
        },
        passive,
      )
      if (scrollEnd) el.addEventListener('scrollend', settle, { signal })

      // Input that can scroll the scroller.
      const lift = () => (pressing = false)
      el.addEventListener(
        'pointerdown',
        () => {
          pressing = true
          input()
        },
        passive,
      )
      addEventListener('pointerup', lift, passive)
      addEventListener('pointercancel', lift, passive)
      el.addEventListener(
        'touchstart',
        () => {
          touching = true
          input()
        },
        passive,
      )
      for (const type of ['touchend', 'touchcancel'] as const) {
        el.addEventListener(
          type,
          (event) => {
            // Synthetic events may carry no touch list.
            touching = ((event as TouchEvent).touches?.length ?? 0) > 0
          },
          passive,
        )
      }
      el.addEventListener(
        'wheel',
        (event) => {
          // A wheel across the axis scrolls something else (the page, a page's own content).
          const along = inline ? Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.shiftKey : Math.abs(event.deltaY) >= Math.abs(event.deltaX)
          if (along) input()
        },
        passive,
      )
      el.addEventListener(
        'keydown',
        (event) => {
          const keys = inline ? INLINE_KEYS : BLOCK_KEYS
          const target = event.target
          if (keys.has(event.key) && !(target instanceof Element && target.closest(EDITABLE))) input()
        },
        passive,
      )

      const snapTarget = (event: Event) => {
        const { snapTargetBlock, snapTargetInline } = event as SnapEvent
        const target = inline ? snapTargetInline : snapTargetBlock
        const snapTargets = list()
        return target ? snapTargets.findIndex((item) => item === target || item.contains(target)) : -1
      }

      if ('onscrollsnapchange' in el) {
        el.addEventListener(
          'scrollsnapchange',
          (event) => {
            // Chromium can report the new target before the scroll event.
            claim(el)
            const found = snapTarget(event)
            const item = list()[found]
            // Trust the reported target only when it rests at the current position (events can be stale).
            if (item && Math.abs(snapPosition(geometry(el), item) - current(el)) < 1) commit(found, source ?? 'layout')
            else sync(source ?? 'layout')
          },
          { signal },
        )
      }
      if ('onscrollsnapchanging' in el) {
        el.addEventListener(
          'scrollsnapchanging',
          (event) => {
            claim(el)
            const found = snapTarget(event)
            if (found < 0 || found === pending) return
            pending = found
            onPending?.(found, { reason: source ?? 'layout', touching })
          },
          { signal },
        )
      }

      const observer = new ResizeObserver(scheduleResnap)
      observer.observe(el)
      for (const item of items) observer.observe(item)
      if (document.readyState !== 'complete') window.addEventListener('load', scheduleResnap, { once: true, signal })

      sync('engine')
      onCleanup(() => {
        controller.abort()
        observer.disconnect()
        cancelAnimationFrame(frame)
        frame = 0
        clearTimeout(timer)
        clearTimeout(guard)
        clearTimeout(wait)
        if (glide) release()
      })
    },
    { immediate: true },
  )

  if (getCurrentScope()) onScopeDispose(stop)

  return {
    index,
    snapTo,
    sync,
    indexAt,
    positions,
    velocity,
    stop,
    /** What moves the scroller in the scroll in progress (`user`, `engine`, `layout`), or null at rest. */
    source: () => source,
    /** True while the engine's own scroll (a `snapTo`, a glide, a re-snap, or its echo) moves the scroller. */
    isOwnScroll: () => source === 'engine' || !!own || !!glide,
    /** True while a finger is on the scroller. */
    touching: () => touching,
  }
}
