import {
  authored,
  claimScrub,
  computed,
  fill,
  formatString,
  getCurrentScope,
  isFlick,
  keyboardInitiated,
  nearest,
  onScopeDispose,
  settleSpring,
  shallowRef,
  stopScroll,
  supportsScrollTimelines,
  trackModality,
  unfill,
  useElement,
  useId,
  useLiveRegion,
  usePointerDrag,
  useReducedMotion,
  useSnapEngine,
  useStrings,
  watch,
  watchEffect,
} from '@ui/core'
import * as en from '@ui/core/strings/en/scroll-carousel'
import type { ScrollCarousel } from './schema'
import {
  COMMANDS,
  DEFAULT_INTERVAL,
  EASE_OUT,
  FOCUSABLE,
  NO_DRAG,
  NOT_SLIDES,
  WRAP_IN,
  WRAP_OUT,
  commandOf,
  isCSSAnimation,
  markerIndex,
  slideSemantics,
  watchRoot,
  type Command,
} from './shared'

/** The behavior: runs once per mount, in an effect scope the element owns (docs/plan.md §3.4). */
export default function behavior() {
  // <scroll-carousel>: the host is the scroll-snap container and its element children are the
  // slides. Native scroll snapping moves the slides (touch, trackpad, wheel and keyboard scrolling
  // stay the browser's); this component observes where they rest and adds what the platform lacks:
  // the active slide, invoker controls and their ARIA, keyboard steps, mouse drag with a momentum
  // release, autoplay that follows WCAG 2.2.2, and the slide-effect fallback. It renders nothing
  // and writes on author nodes only what docs/contracts/element-api.md §1.1 allows.
  //
  // Order in this file: every piece of reactive state, then the functions, then the watchers and
  // listeners, so no callback can run before the state it reads exists. Module-level helpers (shared
  // by every instance) live in shared.ts.

  const { host, internals, props, state, dispatch, onCommand, on, slotted, warn } = useElement<typeof ScrollCarousel>()

  /* ================================================================ state */

  const listeners = new AbortController()
  const { signal } = listeners

  // Slides: the element children of the default slot, minus hidden ones.
  const assigned = slotted()
  /** Bumps when a slide's `hidden` changes, which `slotchange` doesn't report. */
  const revision = shallowRef(0)
  const slides = computed<HTMLElement[]>((previous) => {
    void revision.value
    const next = assigned.value.filter(
      (node): node is HTMLElement => node instanceof HTMLElement && !NOT_SLIDES.has(node.localName) && !node.hidden,
    )
    return previous && previous.length === next.length && previous.every((slide, i) => slide === next[i]) ? previous : next
  })

  // Rest positions come from layout (`offsetLeft`), not painted boxes: a slide effect scales or
  // moves a slide that is partly in view, and a release aimed there would glide past the point the
  // slide snaps to once it is in place.
  const engine = useSnapEngine(host, { targets: slides, axis: 'inline', measure: 'layout' })
  // The slide asked for before behavior mounted (attribute or property) is where the carousel starts.
  if (props.index > 0) engine.snapTo(props.index, { instant: true })

  /** The slide the carousel rests on. It changes when scrolling settles, never mid-drag. */
  const current = shallowRef(engine.index.value)
  if (current.value >= 0 && props.index !== current.value) props.index = current.value
  /** The slide a programmatic scroll is heading to, so repeated presses count from it. */
  let target: number | undefined
  /** Announce the next resting slide: set by commands and keys, dropped when the person scrolls. */
  let announceNext = false

  // Geometry.
  const atStart = shallowRef(true)
  const atEnd = shallowRef(true)
  const overflow = shallowRef(false)
  let scrolling = false
  let edgeFrame = 0
  let idle: ReturnType<typeof setTimeout> | undefined
  const hasScrollEnd = 'onscrollend' in window

  // Controls.
  const nativeSupported = typeof CSS !== 'undefined' && CSS.supports('selector(::scroll-button(*))')
  /** `native-controls` where ::scroll-button and ::scroll-marker exist: the skin draws the controls. */
  const native = computed(() => props.nativeControls && nativeSupported)
  /** Invokers of this carousel's commands: found by `commandfor`, or met through `event.source`. */
  const controls = shallowRef<HTMLButtonElement[]>([])
  /** Invokers pointed at the carousel with `commandForElement`, which no attribute reveals. */
  const sources = new Set<HTMLButtonElement>()
  /** Prev, next and markers: the controls that navigate (and pause autoplay while in use). */
  const navigation = computed(() => controls.value.filter((button) => commandOf(button) !== '--toggle-autoplay'))

  // Mouse drag.
  /** From a mouse drag's start until its release has come to rest. */
  const dragging = shallowRef(false)
  let dragFrom = -1
  /** The scroll position the drag counts from: where the row was when the drag locked, plus dx then. */
  let origin = 0
  let cancelRelease: (() => void) | undefined
  /** A press stopped a release in flight; if no drag follows, the carousel still has to settle. */
  let interrupted = false

  // Loop wrap.
  /** The fade of a wrap around the end in flight: out before the jump, back in after it. */
  let wrapping: Animation | undefined
  /** The slide a wrap jumps to once its fade-out ends. */
  let wrapTo: number | undefined

  // Autoplay.
  const autoplayAttribute = shallowRef(host.hasAttribute('autoplay'))
  const warned = new Set<string>()
  /** Development warnings, once each; callers guard with import.meta.env.DEV so the text isn't shipped. */
  const warnOnce = (message: string) => {
    if (warned.has(message)) return
    warned.add(message)
    warn(message)
  }
  /** The autoplay interval in ms; 0 while autoplay is off. */
  const interval = computed(() => {
    const text = props.autoplay.trim()
    if (!text) return autoplayAttribute.value ? DEFAULT_INTERVAL : 0
    const match = /^(\d*\.?\d+)(ms|s)?$/i.exec(text)
    if (!match) {
      if (import.meta.env.DEV) warnOnce(`autoplay="${text}" is not a time: use a CSS time such as "6s" or "6000ms"`)
      return 0
    }
    const ms = Number(match[1]) * (match[2]?.toLowerCase() === 's' ? 1000 : 1)
    if (import.meta.env.DEV && ms > 0 && ms < 1000) warnOnce(`autoplay="${text}" changes slides faster than once a second, too fast to read`)
    return ms > 0 ? ms : 0
  })
  const reduced = useReducedMotion()
  /** The person's choice through the pause button. Reduced motion starts, and turns, autoplay off. */
  const stopped = shallowRef(reduced.value)
  /** Autoplay is on: set and not stopped with the pause button. It may still wait for a moment. */
  const autoplayOn = computed(() => interval.value > 0 && !stopped.value)
  const hovered = shallowRef(false)
  const hoveredNodes = new Set<Element>()
  const pageVisible = shallowRef(document.visibilityState !== 'hidden')
  const inView = shallowRef(true)
  /** Rotating right now: on, and nobody is hovering, dragging or looking elsewhere. */
  const playing = computed(
    () =>
      autoplayOn.value &&
      !hovered.value &&
      !dragging.value &&
      pageVisible.value &&
      inView.value &&
      overflow.value &&
      slides.value.length > 1,
  )
  let timer: ReturnType<typeof setTimeout> | undefined
  let armedAt = 0
  let remaining = interval.value

  // Tab order.
  let ownTabindex = false
  let contentFrame = 0

  const live = useLiveRegion()
  const generatedId = useId()
  /** The carousel gave itself its id: it goes again on unmount. */
  let ownId = false

  /* ============================================================== functions */

  /** The carousel's id, given one when its controls need to point at it (`commandForElement` needs none). */
  function hostId() {
    if (!host.id) {
      host.id = generatedId
      ownId = true
    }
    return host.id
  }

  // Role descriptions and slide names in the language of the nearest lang (packs load on demand).
  const t = useStrings({ carousel: en.carousel, slide: en.slide, slideLabel: en.slideLabel })

  /** The accessible name of a slide, as announced after a command moved to it. */
  function nameOf(slide: Element) {
    const ids = slide.getAttribute('aria-labelledby')?.trim()
    if (ids) {
      const root = slide.getRootNode() as Document | ShadowRoot
      const text = ids
        .split(/\s+/)
        .map((id) => root.getElementById?.(id)?.textContent?.replace(/\s+/g, ' ').trim() ?? '')
        .filter(Boolean)
        .join(' ')
      if (text) return text
    }
    const label = slide.getAttribute('aria-label')?.trim()
    if (label) return label
    // A slide without the slide semantics (a link, an image) keeps its own name.
    if (slide instanceof HTMLImageElement) return slide.alt.trim()
    return slide.textContent?.replace(/\s+/g, ' ').trim() ?? ''
  }

  /** Releases what the carousel wrote on a slide: its ARIA, and `data-active` unless it stays a slide. */
  function forget(slide: Element, active = true) {
    unfill(slide, 'role')
    unfill(slide, 'aria-roledescription')
    unfill(slide, 'aria-label')
    if (active) slide.removeAttribute('data-active')
  }

  /** Edges from geometry: in-flow sentinels would become grid tracks or flex items of the slide layout. */
  function measure() {
    const max = host.scrollWidth - host.clientWidth
    const rtl = getComputedStyle(host).direction === 'rtl'
    const offset = Math.min(Math.max(rtl ? -host.scrollLeft : host.scrollLeft, 0), Math.max(max, 0))
    overflow.value = max > 1
    atStart.value = offset <= 1
    atEnd.value = offset >= max - 1
  }

  /** The scroll position each slide rests at (the engine reads layout, so slide effects don't skew it). */
  const restPositions = () => engine.positions()

  /** The slide resting at the current scroll position: the current one while it still rests there. */
  function restingSlide(points = restPositions()) {
    const here = host.scrollLeft
    const kept = points[current.value]
    return kept !== undefined && Math.abs(kept - here) < 1 ? current.value : nearest(points, here)
  }

  /** The next slide from `from` in `direction` that rests somewhere else, or -1 at that edge. */
  function neighbor(from: number, direction: 1 | -1) {
    const points = restPositions()
    const here = points[from]
    if (here === undefined) return -1
    for (let i = from + direction; i >= 0 && i < points.length; i += direction) {
      if (Math.abs((points[i] ?? here) - here) >= 1) return i
    }
    return -1
  }

  interface GoOptions {
    instant?: boolean
    announce?: boolean
  }

  function go(index: number, { instant = false, announce = false }: GoOptions = {}) {
    const count = slides.value.length
    if (!count || !Number.isFinite(index)) return
    const next = Math.min(Math.max(Math.round(index), 0), count - 1)
    cancelGlide()
    cancelWrap(true)
    announceNext = announce && !playing.value && next !== current.value
    target = next
    engine.snapTo(next, { instant })
    // An instant move, or one that needs no scrolling, is already committed.
    if (engine.index.value === next) target = undefined
  }

  /** One slide forward (1) or back (-1). `wrap` goes around at the ends (loop, autoplay). */
  function step(direction: 1 | -1, options: GoOptions & { wrap?: boolean } = {}) {
    const count = slides.value.length
    if (!count) return
    const from = target ?? current.value
    if (from < 0) return go(0, options)
    const next = neighbor(from, direction)
    if (next >= 0) return go(next, options)
    if (!options.wrap || !overflow.value) return
    const wrapped = direction > 0 ? 0 : count - 1
    if (options.instant) go(wrapped, options)
    else wrap(wrapped, options)
  }

  /**
   * Going around the end is not a scroll: rewinding would stream every slide past, backwards, as
   * "next" is pressed. The slides dip out, the row jumps, and they come back (DESIGN.md: an opacity
   * crossfade, also under reduced motion, where it is the gentler alternative to the jump).
   */
  function wrap(index: number, { announce = false }: GoOptions) {
    cancelGlide()
    cancelWrap()
    announceNext = announce && !playing.value && index !== current.value
    target = index
    const out = host.animate({ opacity: [1, 0] }, { duration: WRAP_OUT, easing: EASE_OUT, fill: 'forwards' })
    wrapping = out
    wrapTo = index
    out.finished.then(
      () => {
        if (wrapping !== out) return
        wrapTo = undefined
        engine.snapTo(index, { instant: true })
        if (engine.index.value === index) target = undefined
        const back = host.animate({ opacity: [0, 1] }, { duration: WRAP_IN, easing: EASE_OUT })
        out.cancel()
        wrapping = back
        back.finished.then(
          () => {
            if (wrapping === back) wrapping = undefined
          },
          () => {},
        )
      },
      () => {},
    )
  }

  /**
   * Stops a wrap in flight, and the slides show at once. Before the jump the row stays put, unless
   * `jump`: another command follows (next, next at the end), so it counts from the wrapped slide.
   */
  function cancelWrap(jump = false) {
    const animation = wrapping
    if (!animation) return
    const pending = wrapTo
    wrapping = undefined
    wrapTo = undefined
    if (jump && pending !== undefined) engine.snapTo(pending, { instant: true })
    animation.cancel()
  }

  function invokes(button: HTMLButtonElement) {
    const id = host.id
    if (id && button.getAttribute('commandfor') === id) return true
    return (button as HTMLButtonElement & { commandForElement?: Element | null }).commandForElement === host
  }

  function scan() {
    if (native.value) {
      controls.value = []
      return
    }
    const found = new Set<HTMLButtonElement>()
    const root = host.getRootNode()
    const id = host.id
    if (id && (root instanceof Document || root instanceof ShadowRoot)) {
      for (const button of root.querySelectorAll<HTMLButtonElement>(`button[commandfor="${CSS.escape(id)}"]`)) found.add(button)
    }
    for (const source of sources) {
      if (source.isConnected && invokes(source)) found.add(source)
      else sources.delete(source)
    }
    controls.value = [...found].filter((button) => COMMANDS.has(commandOf(button)))
  }

  /** Learns an invoker from a command event, for ones set up without an attribute. */
  function remember(source: Element | null) {
    if (!(source instanceof HTMLButtonElement)) return null
    if (!native.value && !controls.value.includes(source)) {
      sources.add(source)
      scan()
    }
    return source
  }

  /**
   * Removed and inserted again in one task, the host keeps its behavior but the browser resets its
   * scroll position, silently. Back to the slide it was on (or heading to), before the next frame.
   */
  function restoreAfterMove(records: MutationRecord[]) {
    const moved = records.some(
      (record) => record.type === 'childList' && [...record.addedNodes].some((node) => node === host || (node instanceof Element && node.contains(host))),
    )
    if (!moved || !host.isConnected || dragging.value) return
    const index = target ?? current.value
    const point = restPositions()[index]
    if (point !== undefined && Math.abs(point - host.scrollLeft) >= 1) engine.snapTo(index, { instant: true })
  }

  function releaseControl(button: HTMLButtonElement) {
    unfill(button, 'aria-controls')
    switch (commandOf(button) as Command) {
      case '--prev':
      case '--next':
        button.removeAttribute('aria-disabled')
        break
      case '--go':
        button.removeAttribute('aria-current')
        break
      case '--toggle-autoplay':
        button.removeAttribute('aria-pressed')
        break
    }
  }

  function arm() {
    clearTimeout(timer)
    armedAt = performance.now()
    timer = setTimeout(advance, remaining)
  }

  /** Pauses the countdown and keeps what is left of it: a hover resumes where it stopped. */
  function hold() {
    if (timer === undefined) return
    clearTimeout(timer)
    timer = undefined
    remaining = Math.max(0, remaining - (performance.now() - armedAt))
  }

  /** A new slide gets the whole interval. */
  function restartTimer() {
    clearTimeout(timer)
    timer = undefined
    remaining = interval.value
    if (playing.value) arm()
  }

  function advance() {
    timer = undefined
    // Never pull the slides from under a scroll in progress; the next resting slide restarts the count.
    if (scrolling || !playing.value) {
      remaining = interval.value
      if (playing.value) arm()
      return
    }
    const before = current.value
    step(1, { wrap: true })
    if ((target ?? current.value) === before) restartTimer()
  }

  /**
   * APG carousel: rotation stops for good once keyboard focus lands in the carousel or on a control
   * that navigates it, and only the pause button starts it again. (A mouse click that focuses a link
   * is not keyboard focus: hover already pauses the carousel under the pointer.)
   */
  function onFocusIn(event: Event) {
    if (interval.value && event.target instanceof Element && event.target.matches(':focus-visible')) stopped.value = true
  }

  /** Hover on `node` pauses autoplay, and keyboard focus stops it. */
  function track(node: Element) {
    const controller = new AbortController()
    const options = { signal: controller.signal }
    node.addEventListener(
      'pointerenter',
      () => {
        hoveredNodes.add(node)
        hovered.value = true
      },
      options,
    )
    node.addEventListener(
      'pointerleave',
      () => {
        hoveredNodes.delete(node)
        hovered.value = hoveredNodes.size > 0
      },
      options,
    )
    node.addEventListener('focusin', onFocusIn, options)
    if (node.matches(':hover')) {
      hoveredNodes.add(node)
      hovered.value = true
    }
    return () => {
      controller.abort()
      hoveredNodes.delete(node)
      hovered.value = hoveredNodes.size > 0
    }
  }

  function updateTabindex() {
    const focusable = [...host.querySelectorAll<HTMLElement>(FOCUSABLE)].some(
      (node) => node.getAttribute('tabindex') !== '-1' && !(node as HTMLButtonElement).disabled && !node.closest('[hidden], [inert]'),
    )
    if (!focusable && !host.hasAttribute('tabindex')) {
      host.setAttribute('tabindex', '0')
      ownTabindex = true
    } else if (focusable && ownTabindex) {
      if (host.getAttribute('tabindex') === '0') host.removeAttribute('tabindex')
      ownTabindex = false
    }
  }

  function onScrollbar(event: PointerEvent) {
    const box = host.getBoundingClientRect()
    return event.clientY > box.top + host.clientTop + host.clientHeight
  }

  /** A press that may drag the row: a mouse, off the scrollbar and off controls inside a slide. */
  function canDrag(event: PointerEvent) {
    return event.pointerType === 'mouse' && overflow.value && !onScrollbar(event) && !(event.target instanceof Element && event.target.closest(NO_DRAG))
  }

  function settleDrag() {
    cancelRelease = undefined
    interrupted = false
    engine.sync()
    state('dragging', false)
    dragging.value = false
  }

  /** Stops a release in flight. The carousel settles where it is, unless a new drag takes over. */
  function cancelGlide(keepDragging = false) {
    const cancel = cancelRelease
    if (!cancel) return
    cancel()
    cancelRelease = undefined
    if (!keepDragging) settleDrag()
  }

  /**
   * Scrolls from `from` to `to` on DESIGN.md's default spring (perceptual 0.4 s, no bounce), starting
   * at `velocity` (px/ms), so the drag and the snap have no seam.
   */
  function glide(from: number, to: number, velocity: number) {
    const run = settleSpring(from, to, { velocity, restSpeed: 0.02 }, (value) => (host.scrollLeft = value))
    void run.done.then((arrived) => {
      if (arrived && cancelRelease === stop) settleDrag()
    })
    const stop = () => run.stop()
    cancelRelease = stop
  }

  /** Where a released drag comes to rest: momentum decides, and a flick moves at least one slide. */
  function release(pointerVelocity: number, projection: number, canceled: boolean) {
    const points = restPositions()
    if (!points.length) return settleDrag()
    const here = host.scrollLeft
    let next = nearest(points, canceled ? here : here - projection)
    const from = dragFrom >= 0 ? dragFrom : nearest(points, here)
    // +1 when larger indexes lie the way the content was thrown (reversed right to left).
    const order = Math.sign((points.at(-1) ?? 0) - (points[0] ?? 0)) || 1
    const thrown = Math.sign(-pointerVelocity) * order
    if (!canceled && thrown !== 0 && isFlick(pointerVelocity)) {
      const toward = neighbor(from, thrown > 0 ? 1 : -1)
      if (toward >= 0 && Math.sign(next - from) !== thrown) next = toward
    }
    // `scroll-snap-stop: always` means no gesture passes a slide, a drag included.
    const direction = Math.sign(next - from)
    const slide = slides.value[from]
    if (direction !== 0 && slide && getComputedStyle(slide).scrollSnapStop === 'always') {
      const limit = neighbor(from, direction > 0 ? 1 : -1)
      if (limit >= 0 && Math.sign(next - limit) === direction) next = limit
    }
    const to = points[next] ?? here
    if (Math.abs(to - here) < 0.5) {
      host.scrollLeft = to
      return settleDrag()
    }
    // Reduced motion keeps the glide, gentler: the same no-bounce spring, without the throw's speed
    // (DESIGN.md: the release spring becomes the default spring). A jump would be the harsher motion.
    glide(here, to, reduced.value ? 0 : -pointerVelocity)
  }

  /* ============================================================ slide state */

  watch(
    [engine.index, dragging],
    ([index, busy]) => {
      if (busy || index < 0) return
      if (index === target) target = undefined
      if (index === current.value) {
        // A move someone stopped (a press, a wheel) leaves `index` naming the slide it was heading to.
        if (target === undefined && props.index !== index) props.index = index
        return
      }
      const previous = current.value
      current.value = index
      target = undefined
      props.index = index
      if (previous >= 0) dispatch('slidechange', { detail: { index, previous } })
      if (announceNext) {
        announceNext = false
        const slide = slides.value[index]
        if (slide) live.announce(nameOf(slide))
      }
      restartTimer()
    },
    { flush: 'sync' },
  )

  // `index` set from outside (property or attribute) scrolls there. A value out of range (or not a
  // number) reads back as the slide it resolves to, even when the carousel doesn't move.
  watch(
    () => props.index,
    (index) => {
      const count = slides.value.length
      if (!count) return
      const valid = Number.isFinite(index) ? Math.min(Math.max(Math.round(index), 0), count - 1) : (target ?? current.value)
      if (valid !== index) {
        // The watcher runs again with the valid value, and moves there if it has to.
        if (valid >= 0) props.index = valid
        return
      }
      if (index !== current.value && index !== target) go(index)
    },
  )

  watchEffect(() => {
    const index = current.value
    slides.value.forEach((slide, i) => slide.toggleAttribute('data-active', i === index))
  })

  // APG carousel: role group, a "slide" role description, and an "n of N" label for slides the
  // author didn't name. Only missing values are filled in, and only on plain container slides: a
  // link, image or article slide keeps its own role and name (slideSemantics).
  watchEffect(() => {
    const list = slides.value
    const own = props.slideLabel.trim()
    const slide = t('slide')
    internals.ariaRoleDescription = t('carousel')
    list.forEach((node, i) => {
      const semantics = slideSemantics(node)
      if (semantics === 'none') {
        forget(node, false)
        if (import.meta.env.DEV && authored(node, 'role') === null) {
          warnOnce(
            `a <${node.localName}> slide keeps its own role and name, without the slide semantics: put links, buttons, images and articles inside a <div> slide`,
          )
        }
        return
      }
      if (semantics === 'all') fill(node, 'role', 'group')
      else unfill(node, 'role')
      fill(node, 'aria-roledescription', slide)
      const position = { index: i + 1, count: list.length }
      if (!node.hasAttribute('aria-labelledby')) fill(node, 'aria-label', own ? formatString(t.lang, own, position) : t('slideLabel', position))
    })
  })

  watch(slides, (list, previous) => {
    for (const slide of previous ?? []) if (!list.includes(slide)) forget(slide)
  })

  /* ================================================================ geometry */

  host.addEventListener(
    'scroll',
    () => {
      scrolling = true
      if (!edgeFrame) {
        edgeFrame = requestAnimationFrame(() => {
          edgeFrame = 0
          measure()
        })
      }
      if (hasScrollEnd) return
      clearTimeout(idle)
      idle = setTimeout(() => (scrolling = false), 150)
    },
    { passive: true, signal },
  )
  if (hasScrollEnd) {
    host.addEventListener(
      'scrollend',
      () => {
        scrolling = false
        measure()
        if (target === undefined && !dragging.value && current.value >= 0 && props.index !== current.value) props.index = current.value
      },
      { signal },
    )
  }

  const resize = new ResizeObserver(() => measure())
  watch(
    slides,
    (list) => {
      resize.disconnect()
      resize.observe(host)
      for (const slide of list) resize.observe(slide)
      measure()
    },
    { immediate: true },
  )

  watchEffect(() => {
    state('at-start', atStart.value)
    state('at-end', atEnd.value)
    state('overflow', overflow.value)
  })

  /* ================================================================ controls */

  const root = host.getRootNode()
  if (root instanceof Document || root instanceof ShadowRoot) onScopeDispose(watchRoot(root, { invokers: scan, records: restoreAfterMove }))
  watch(native, scan, { immediate: true })

  watchEffect(() => state('controls', native.value || navigation.value.length > 0))

  watch(controls, (list, previous) => {
    for (const button of previous ?? []) if (!list.includes(button)) releaseControl(button)
  })

  // Controls follow the carousel: prev and next are aria-disabled at the edges (focus stays on them),
  // the marker of the active slide is aria-current, and the pause button is pressed while autoplay is on.
  watchEffect(() => {
    const index = current.value
    const blocked = !overflow.value
    const loop = props.loop
    const start = atStart.value
    const end = atEnd.value
    const pressed = String(autoplayOn.value)
    const id = controls.value.length ? hostId() : ''
    for (const button of controls.value) {
      // The controls say what they control (`aria-controls`); the skin styles only such buttons.
      fill(button, 'aria-controls', id)
      switch (commandOf(button) as Command) {
        case '--prev':
          if (blocked || (!loop && start)) button.setAttribute('aria-disabled', 'true')
          else button.removeAttribute('aria-disabled')
          break
        case '--next':
          if (blocked || (!loop && end)) button.setAttribute('aria-disabled', 'true')
          else button.removeAttribute('aria-disabled')
          break
        case '--go':
          if (markerIndex(button) === index) button.setAttribute('aria-current', 'true')
          else button.removeAttribute('aria-current')
          break
        case '--toggle-autoplay':
          button.setAttribute('aria-pressed', pressed)
          break
      }
    }
  })

  trackModality()

  onCommand('--next', (event) => {
    remember(event.source)
    step(1, { wrap: props.loop, instant: keyboardInitiated(), announce: true })
  })

  onCommand('--prev', (event) => {
    remember(event.source)
    step(-1, { wrap: props.loop, instant: keyboardInitiated(), announce: true })
  })

  onCommand('--go', (event) => {
    const source = remember(event.source)
    const index = source ? markerIndex(source) : -1
    if (index < 0) {
      if (import.meta.env.DEV) warnOnce('--go needs the slide number in data-index, from 0: <button commandfor="…" command="--go" data-index="2">')
      return
    }
    go(index, { instant: keyboardInitiated(), announce: true })
  })

  onCommand('--toggle-autoplay', (event) => {
    remember(event.source)
    if (!interval.value) {
      if (import.meta.env.DEV) warnOnce('--toggle-autoplay does nothing without the autoplay attribute')
      return
    }
    stopped.value = !stopped.value
    if (!stopped.value) remaining = interval.value
  })

  // With focus on the carousel itself: ←/→ step one slide (following the reading direction), Home and
  // End go to the ends. Keyboard steps don't animate (DESIGN.md).
  on('keydown', (event) => {
    if (event.target !== host || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const rtl = getComputedStyle(host).direction === 'rtl'
    const options = { instant: true, announce: true, wrap: props.loop }
    switch (event.key) {
      case 'ArrowRight':
        step(rtl ? -1 : 1, options)
        break
      case 'ArrowLeft':
        step(rtl ? 1 : -1, options)
        break
      case 'Home':
        go(0, options)
        break
      case 'End':
        go(slides.value.length - 1, options)
        break
      default:
        return
    }
    event.preventDefault()
  })

  /* ================================================================ autoplay */

  const attributes = new MutationObserver(() => (autoplayAttribute.value = host.hasAttribute('autoplay')))
  attributes.observe(host, { attributes: true, attributeFilter: ['autoplay'] })

  watch(reduced, (on) => {
    if (on) stopped.value = true
  })

  document.addEventListener('visibilitychange', () => (pageVisible.value = document.visibilityState !== 'hidden'), { signal })

  watch(
    () => interval.value > 0,
    (on, _, onCleanup) => {
      if (!on) return
      const observer = new IntersectionObserver((entries) => {
        for (const entry of entries) inView.value = entry.isIntersecting
      })
      observer.observe(host)
      onCleanup(() => {
        observer.disconnect()
        inView.value = true
      })
    },
    { immediate: true },
  )

  // Hover pauses autoplay and keyboard focus stops it, on the slides and on the controls that navigate
  // them: arrows usually sit over the slides, and a slide must never change right under a press.
  watch(
    () => [host, ...navigation.value],
    (nodes, _, onCleanup) => {
      const stops = nodes.map(track)
      const active = document.activeElement
      if (interval.value && active && nodes.some((node) => node === active || node.contains(active)) && active.matches(':focus-visible')) {
        stopped.value = true
      }
      onCleanup(() => stops.forEach((stop) => stop()))
    },
    { immediate: true },
  )

  // While it rotates, the slides don't announce themselves (APG carousel: aria-live off).
  watchEffect(() => {
    state('playing', playing.value)
    internals.ariaLive = playing.value ? 'off' : 'polite'
  })

  watch(playing, (on) => (on ? arm() : hold()))
  watch(interval, () => restartTimer())
  if (playing.value) arm()

  if (import.meta.env.DEV) {
    watch([interval, controls, native], ([ms, list, nativeMode]) => {
      if (!ms || nativeMode || list.some((button) => commandOf(button) === '--toggle-autoplay')) return
      warnOnce('autoplay needs a pause button (WCAG 2.2.2): add <button commandfor="…" command="--toggle-autoplay"> before the carousel')
    })
  }

  /* =============================================================== tab order */

  // Keyboard users reach the carousel through its content; with none focusable, the host itself
  // joins the tab order (a scrollable region must be reachable). A tabindex the author set stays.
  const content = new MutationObserver((records) => {
    if (records.some((record) => record.attributeName === 'hidden' && (record.target as Element).parentElement === host)) revision.value++
    if (!contentFrame) {
      contentFrame = requestAnimationFrame(() => {
        contentFrame = 0
        updateTabindex()
      })
    }
  })
  content.observe(host, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['hidden', 'inert', 'tabindex', 'href', 'disabled', 'contenteditable', 'controls'],
  })
  updateTabindex()

  /* ============================================================== mouse drag */

  // Touch and trackpads scroll natively. A mouse drags the slides 1:1 with snapping off; the release
  // glides on a spring that starts at the pointer's velocity, so the drag and the snap have no seam.

  // Registered before the drag controller, so a press stops the row before the drag reads where it is.
  host.addEventListener(
    'pointerdown',
    (event) => {
      const mouse = event.pointerType === 'mouse' && event.button === 0
      if (cancelRelease) {
        cancelGlide(mouse)
        interrupted = mouse
        return
      }
      // A press grabs a programmatic scroll in flight (a command, autoplay, `index`, a loop wrap),
      // as a finger stops a moving list: the row holds still under the pointer, and a drag carries
      // on from there instead of throwing it back to where the press found it.
      if (!mouse || !canDrag(event) || (target === undefined && !wrapping)) return
      target = undefined
      announceNext = false
      cancelWrap()
      // Snapping off first, in this task, or the browser would snap the stopped row to a slide.
      state('dragging', true)
      dragging.value = true
      stopScroll(host)
      interrupted = true
    },
    { signal },
  )

  for (const type of ['pointerup', 'pointercancel'] as const) {
    addEventListener(
      type,
      () => {
        // The press that stopped a release never became a drag: settle from where it stopped.
        if (interrupted && !drag.dragging.value) release(0, 0, true)
      },
      { signal },
    )
  }

  // Wheel, trackpad and touch scrolling take over from anything programmatic.
  for (const type of ['wheel', 'touchstart'] as const) {
    host.addEventListener(
      type,
      () => {
        target = undefined
        announceNext = false
        cancelWrap()
        cancelGlide()
      },
      { passive: true, signal },
    )
  }

  const drag = usePointerDrag(host, {
    axis: 'x',
    scroll: host,
    filter: canDrag,
    onStart: ({ dx }) => {
      // The row follows the mouse from where it is when the drag locks. The controller counts from
      // where it was at the press, which a scroll that took a frame or two to stop has since left.
      origin = host.scrollLeft + dx
      target = undefined
      announceNext = false
      interrupted = false
      // Where the drag picked the row up: a press may have caught a glide or a scroll mid-way.
      dragFrom = restingSlide()
      // Before the first scrollLeft write, in the same task, so snapping is already off.
      state('dragging', true)
      dragging.value = true
      // A release outside the window (or outside an embedding frame, in Firefox) may never send
      // pointerup: the first move with no button held ends the drag instead of following the mouse.
      const released = new AbortController()
      addEventListener(
        'pointermove',
        (event) => {
          if (!drag.dragging.value) released.abort()
          else if (event.pointerType === 'mouse' && event.buttons === 0) {
            released.abort()
            drag.cancel()
          }
        },
        { capture: true, passive: true, signal: AbortSignal.any([signal, released.signal]) },
      )
    },
    onMove: ({ dx }) => {
      host.scrollLeft = origin - dx
    },
    onEnd: ({ velocity, projection, canceled }) => release(velocity.x, projection.x, canceled),
  })

  /* =========================================================== slide effects */

  // Slide effects are the author's CSS animations on a view timeline (the skin ships an optional
  // one). Without scroll-driven animations (Firefox) those animations are scrubbed from each slide's
  // progress through the carousel. The scrubber runs on Motion, so it loads only once a slide has a
  // CSS animation, after a synchronous first scrub so nothing flashes meanwhile.
  if (!supportsScrollTimelines()) {
    const scope = getCurrentScope()
    let loading: Promise<unknown> | undefined
    /** Animations this carousel scrubs. */
    const owned = new WeakSet<Animation>()
    // Scroll-bound animations leave their duration `auto`, which resolves to 0 without scroll
    // timelines; time-based ones (a spinner in a slide) have a real duration and keep running.
    // One claimed by another scrubber (a scroll-scene in a slide) is theirs.
    const scrollBound = (animation: CSSAnimation) => {
      if (owned.has(animation)) return true
      if (Number(animation.effect?.getTiming().duration)) return false
      if (!claimScrub(animation, host)) return false
      owned.add(animation)
      return true
    }

    const prime = () => {
      const box = host.getBoundingClientRect()
      const rtl = getComputedStyle(host).direction === 'rtl'
      let found = false
      for (const slide of slides.value) {
        // getAnimations() flushes styles, so animations a state just started are already listed.
        const animations = slide.getAnimations({ subtree: true }).filter(isCSSAnimation).filter(scrollBound)
        if (!animations.length) continue
        found = true
        const rect = slide.getBoundingClientRect()
        const size = box.width + rect.width
        const progress = size > 0 ? Math.min(Math.max((rtl ? rect.right - box.left : box.right - rect.left) / size, 0), 1) : 0
        for (const animation of animations) {
          if (!Number(animation.effect?.getTiming().duration)) animation.effect?.updateTiming({ duration: 1000 })
          if (animation.playState !== 'paused') animation.pause()
          const timing = animation.effect?.getTiming()
          const iterations = Number(timing?.iterations ?? 1)
          const span = Number(timing?.duration) * (Number.isFinite(iterations) ? iterations : 1)
          animation.currentTime = (Number(timing?.delay) || 0) + progress * span
        }
      }
      return found
    }

    const activate = () => {
      if (!prime() || loading) return
      loading = import('./effects').then(({ scrubSlides }) => {
        if (scope?.active) scope.run(() => scrubSlides(host, slides, scrollBound, host))
      })
    }

    watch([slides, overflow], activate, { immediate: true })
    host.addEventListener('animationstart', activate, { signal })
  }

  /* ================================================================ teardown */

  if (import.meta.env.DEV) {
    queueMicrotask(() => {
      if (!host.hasAttribute('aria-label') && !host.hasAttribute('aria-labelledby')) {
        warnOnce('name the carousel with aria-label or aria-labelledby; its role description already says "carousel"')
      }
    })
  }

  onScopeDispose(() => {
    listeners.abort()
    cancelGlide()
    cancelWrap()
    clearTimeout(timer)
    clearTimeout(idle)
    cancelAnimationFrame(edgeFrame)
    cancelAnimationFrame(contentFrame)
    resize.disconnect()
    content.disconnect()
    attributes.disconnect()
    for (const button of controls.value) releaseControl(button)
    for (const slide of slides.value) forget(slide)
    if (ownTabindex && host.getAttribute('tabindex') === '0') host.removeAttribute('tabindex')
    if (ownId && host.id === generatedId) host.removeAttribute('id')
    internals.ariaRoleDescription = null
    internals.ariaLive = null
  })
}
