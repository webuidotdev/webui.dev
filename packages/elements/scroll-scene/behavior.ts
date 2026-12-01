import {
  bodyScrolls,
  closestFlat,
  computed,
  COVER_RANGE as COVER,
  describePort,
  documentScroller,
  formatRange,
  measureView as measure,
  onScopeDispose,
  parseRange,
  rangeBounds,
  scrollOffset,
  scrollParent,
  shallowRef,
  supportsScrollTimelines,
  useElement,
  useReducedMotion,
  watch,
  watchEffect,
  type ScrollPort as Port,
} from '@ui/core'
import type { ScrollScene } from './schema'
import { createSceneScrub } from './scrub'

/** The behavior: runs once per mount, in an effect scope the element owns (docs/plan.md §3.4). */
export default function behavior() {
  // <scroll-scene>: your `@keyframes`, bound to the scene's `--scene` view timeline, run on the
  // platform's scroll-driven animations where they exist. The element then only reports where the
  // scene is: `inview`, `before`/`after` its range, `entered` once the range completes, and
  // `reduced`. Where they're missing (Firefox), or when `source` names another scroller, it also
  // scrubs those same animations from the scroll position (scrub.ts, on the view-progress maths of
  // `@ui/core`). It writes nothing on your
  // nodes: states on the host, `--scene-range` in its own `:host` rule, Web Animations state.

  const { host, props, state, dispatch, setVar, warn } = useElement<typeof ScrollScene>()

  /** Scroll-driven animations with ranges, read once: the engine doesn't change under the page. */
  const native = supportsScrollTimelines()

  /* ------------------------------------------------------------------ reduced motion */

  // The skin and recipes turn movement off under `reduce` with a media query; the state lets
  // author CSS and scripts read the same preference from the scene.
  const reduced = useReducedMotion()
  watchEffect(() => state('reduced', reduced.value))

  /* ------------------------------------------------------------------ range */

  const warned = new Set<string>()
  function warnOnce(message: string) {
    if (warned.has(message)) return
    warned.add(message)
    warn(message)
  }

  const rootFontSize = () => parseFloat(getComputedStyle(host.ownerDocument.documentElement).fontSize) || 16

  const range = computed(() => {
    const parsed = parseRange(props.range, rootFontSize())
    if (!parsed && import.meta.env.DEV) {
      warnOnce(`range="${props.range}" is not an animation range: use a name (cover, contain, entry, exit, entry-crossing, exit-crossing) or an explicit range such as "entry 0% cover 30%". Using cover.`)
    }
    return parsed ?? COVER
  })

  // Discrete: it changes with the attribute, never per frame. Authors bind effects to it with
  // `animation-range: var(--scene-range)`.
  watchEffect(() => setVar('--scene-range', formatRange(range.value)))

  /* ------------------------------------------------------------------ scroll container */

  const horizontal = computed(() => {
    const axis = props.axis
    if (import.meta.env.DEV && !['block', 'inline', 'x', 'y', ''].includes(axis)) warnOnce(`axis="${axis}" is not an axis: use block, inline, x or y.`)
    return axis === 'inline' || axis === 'x'
  })

  /** The scroller native view timelines follow, and the one the scene follows. */
  const nearest = shallowRef<Element>(documentScroller(host))
  const container = shallowRef<Element>(documentScroller(host))
  const port = shallowRef<Port | null>(null)

  function resolveContainer() {
    const closest = scrollParent(host)
    let chosen = closest
    if (props.source) {
      const found = closestFlat(host, props.source)
      if (found) {
        const doc = host.ownerDocument
        // `<html>`, or a `<body>` whose overflow is the viewport's, stand for the document.
        const documentLevel = found === doc.documentElement || (found === doc.body && !bodyScrolls(doc))
        chosen = documentLevel ? documentScroller(host) : found
      } else if (import.meta.env.DEV) {
        warnOnce(`source="${props.source}" matches none of the scene's ancestors; following the nearest scroller instead.`)
      }
    }
    if (closest !== nearest.value) nearest.value = closest
    if (chosen !== container.value) container.value = chosen
    port.value = describePort(chosen, horizontal.value)
  }

  watch([() => props.source, horizontal], resolveContainer, { immediate: true })

  /**
   * Whether the element scrubs the animations itself: without scroll-driven animations, or when
   * the scene follows another scroller than the one native view timelines would pick.
   */
  const scrubbing = computed(() => !native || container.value !== nearest.value)

  /* ------------------------------------------------------------------ progress and states */

  const inView = shallowRef(false)
  /** Sticky with `once`: the range has completed at least once. */
  let entered = false
  /** Any part of the scene inside its scrollport (after insets), from the last measure. */
  let inPort = false
  /** Any part of the scene on screen: its scroller can itself be scrolled out of view. */
  const onScreen = shallowRef(false)

  /** The last measure, for the cheap check while the scene is out of view. */
  let last = { before: true, after: false, start: 0, end: 0, anchor: Number.NaN }

  const animations = createSceneScrub({
    host,
    range: () => range.value,
    port: () => port.value,
    rootFontSize,
    once: () => props.once,
    complete: () => entered && props.once,
  })

  // Scrub where the platform can't; hold natively only for `once`; otherwise leave animations alone.
  watch(
    [scrubbing, () => props.once],
    ([scrub, once]) => animations.setMode(scrub ? 'scrub' : once ? 'native' : 'off'),
    { immediate: true },
  )

  function setInView(next: boolean) {
    if (next === inView.value) return
    inView.value = next
    state('inview', next)
    dispatch('inviewchange', { detail: { inView: next } })
  }

  /** Scroll position along the port's axis, signed so the scene's position grows with it. */
  function signedScroll(current: Port) {
    return current.mirrored ? -scrollOffset(current) : scrollOffset(current)
  }

  /** Reads where the scene is and updates states and, when scrubbing or holding, the animations. */
  function update() {
    const current = port.value
    if (!current || !host.isConnected) return
    const geometry = measure(host, current)
    const [start, end] = rangeBounds(range.value, geometry.subject, geometry.port)
    const before = geometry.position < start
    const after = geometry.position >= end
    last = { before, after, start, end, anchor: geometry.position - signedScroll(current) }
    state('before', before)
    state('after', after)
    if (after) entered = true
    else if (before && !props.once) entered = false
    state('entered', entered)
    animations.update(geometry)
    inPort = geometry.position > 0 && geometry.position < geometry.subject + geometry.port
    setInView(inPort && onScreen.value)
  }

  /**
   * Out of view, a scroll can still carry the scene from before its range to after it (End, Home,
   * a link, a dragged scrollbar) without it ever intersecting. The scroll offset tells where it is
   * without reading layout: measure again only when it crosses to the other side.
   */
  function glance() {
    const current = port.value
    if (!current || !Number.isFinite(last.anchor)) return update()
    const position = last.anchor + signedScroll(current)
    if (position < last.start !== last.before || position >= last.end !== last.after) update()
  }

  watch(
    () => props.once,
    (on) => {
      // Turning `once` off lets held animations follow the scroll again.
      if (!on) animations.release()
      update()
    },
  )

  watch(range, () => {
    // A new range may end before or after the scroll position: the held state starts over.
    if (!props.once) entered = false
    // Effects that follow the scene's range (the skin's, through `--animation-range`) change with it.
    animations.collect()
    update()
  })

  // The skin swaps effects under reduced motion: the new animations join (and, with `once`, hold).
  watch(reduced, () => animations.collect())

  /* ------------------------------------------------------------------ progress variable */

  // Registered once, from script: `@property` in an adopted sheet is ignored inside shadow roots.
  watch(
    () => props.progressVar,
    (on) => {
      if (!on || typeof CSS === 'undefined' || typeof CSS.registerProperty !== 'function') return
      try {
        CSS.registerProperty({ name: '--scene-progress', syntax: '<number>', inherits: false, initialValue: '0' })
      } catch {
        // Already registered, by another scene or by the author's own @property.
      }
      queueMicrotask(() => animations.collect())
    },
    { immediate: true },
  )

  /* ------------------------------------------------------------------ listening */

  /** Whether the scene intersects its scroller: near enough to need a full read on every scroll. */
  const visible = shallowRef(false)

  watch(
    container,
    (scroller, _, onCleanup) => {
      const root = scroller === documentScroller(host)
      const target = root ? host.ownerDocument : scroller
      const controller = new AbortController()
      const options = { passive: true, signal: controller.signal }
      // Scroll events fire once per frame, before animation frames and paint: updating here keeps
      // states and scrubbed animations in the frame the scroll lands in.
      target.addEventListener('scroll', () => (visible.value ? update() : glance()), options)
      // Layout may have moved while the scene was away: read it for real when scrolling settles.
      target.addEventListener('scrollend', () => visible.value || update(), options)
      if (root) host.ownerDocument.defaultView?.addEventListener('resize', update, options)

      const observer = new IntersectionObserver(
        (entries) => {
          const entry = entries.at(-1)
          if (entry) visible.value = entry.isIntersecting
          // Leaving: the last update puts states and animations at the edge they left by.
          update()
        },
        { root: root ? host.ownerDocument : scroller },
      )
      observer.observe(host)
      onCleanup(() => {
        controller.abort()
        observer.disconnect()
      })
    },
    { immediate: true },
  )

  // On screen at all, through every scroller and the viewport: `inview` needs both.
  const screen = new IntersectionObserver((entries) => {
    const entry = entries.at(-1)
    if (entry) onScreen.value = entry.isIntersecting
    setInView(inPort && onScreen.value)
  })
  screen.observe(host)

  // Sizes change progress without a scroll (images load, the viewport rotates). Resize callbacks
  // run after layout and before paint.
  const sizes = new ResizeObserver(() => {
    resolveContainer()
    animations.remeasure()
    update()
  })
  sizes.observe(host)
  watch(
    container,
    (scroller, previous) => {
      if (previous) sizes.unobserve(previous)
      sizes.observe(scroller)
    },
    { immediate: true },
  )

  // The first read, in the task the scene connects in: no frame shows it without its states.
  update()

  onScopeDispose(() => {
    sizes.disconnect()
    screen.disconnect()
    animations.stop()
  })
}
