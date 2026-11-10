import {
  computed,
  onScopeDispose,
  shallowRef,
  useElement,
  useReducedMotion,
  useScrollState,
  watch,
  watchEffect,
} from '@ui/core'
import type { ScrollArea } from './schema'

/** The behavior: runs once per mount, in an effect scope the element owns (docs/plan.md §3.4). */
export default function behavior() {
  // Behavior only: the host is the scroller (mechanics.css). This component reports edge,
  // overflow, direction and scrolling states, makes the host focusable when its content can't
  // take focus, keeps stick-to-bottom areas pinned, runs `--jump`, and scrubs `--scroll`
  // animations where scroll-driven animations are missing. It writes nothing on author nodes;
  // on the host it writes only `tabindex` (when needed) and custom states.

  const { host, props, part, state, dispatch, onCommand, slotted, warn } = useElement<typeof ScrollArea>()

  type Axis = 'x' | 'y' | 'both'
  type Edge = 'start' | 'end'

  /** Distance (px) from the end that still counts as "at the latest content". */
  const LATEST = 2
  /** Longest a smooth jump may suppress pinning when `scrollend` never arrives. */
  const JUMP_TIMEOUT = 1500
  /** What the timeline fallback gives opted-in animations whose duration is `auto` (0 in time). */
  const SCRUB_DURATION = 1000

  const axis = computed<Axis>(() => (props.axis === 'x' || props.axis === 'both' ? props.axis : 'y'))
  /** The main axis is horizontal only for `axis="x"`; `both` follows the vertical axis. */
  const inline = computed(() => axis.value === 'x')
  const children = slotted()
  const start = part('sentinel-start')
  const end = part('sentinel-end')
  const reducedMotion = useReducedMotion()
  const controller = new AbortController()
  const { signal } = controller

  /* ------------------------------------------------------------------ geometry of the main axis */

  /** Right to left matters on the inline axis only. Re-read when scrolling starts. */
  const rtl = shallowRef(host.matches(':dir(rtl)'))

  function range() {
    return Math.max(0, inline.value ? host.scrollWidth - host.clientWidth : host.scrollHeight - host.clientHeight)
  }

  /** Distance scrolled from the start edge; right-to-left inline scrolling runs from 0 to -range. */
  function position() {
    const raw = inline.value ? host.scrollLeft : host.scrollTop
    return Math.min(Math.max(inline.value && rtl.value ? -raw : raw, 0), range())
  }

  function scrollToEdge(edge: Edge, behavior: ScrollBehavior) {
    const target = edge === 'start' ? 0 : range()
    // scrollTo with an explicit behavior ignores an author's `scroll-behavior: smooth` for pins.
    if (inline.value) host.scrollTo({ left: rtl.value ? -target : target, behavior })
    else host.scrollTo({ top: target, behavior })
  }

  /* ------------------------------------------------ edges, direction and scrolling (IntersectionObserver) */

  // `scrolling` starts with the first scroll event and ends on `scrollend`, or after a quiet spell
  // without it (a lone `scroll` when layout clamps the offset), never while a finger or the mouse
  // button still holds the area. The axis is followed and the writing direction re-read by the
  // controller, so it never restarts.
  const { atStart, atEnd, direction, scrolling } = useScrollState(host, { start, end, axis: () => (inline.value ? 'inline' : 'block') })

  /** Overflow across the main axis, which only `axis="both"` has; measured when sizes change. */
  const crossOverflow = shallowRef(false)
  const mainOverflow = computed(() => !(atStart.value && atEnd.value))
  const overflowX = computed(() => (axis.value === 'x' ? mainOverflow.value : axis.value === 'both' && crossOverflow.value))
  const overflowY = computed(() => axis.value !== 'x' && mainOverflow.value)

  function measureCross() {
    crossOverflow.value = axis.value === 'both' && host.scrollWidth - host.clientWidth > 1
  }

  watchEffect(() => {
    state('at-start', atStart.value)
    state('at-end', atEnd.value)
    state('scrolled', !atStart.value)
    state('scrolling', scrolling.value)
    state('overflow-x', overflowX.value)
    state('overflow-y', overflowY.value)
    for (const name of ['up', 'down', 'left', 'right'] as const) state(`direction-${name}`, direction.value === name)
  })

  /* ------------------------------------------------------------------ focusable region */

  // An overflowing area whose content can't take focus gets `tabindex=0`, so keyboard users can
  // scroll it (Chromium and Firefox do this natively; WebKit doesn't). The author's own tabindex
  // is never touched.
  const FOCUSABLE =
    'a[href], area[href], button, input:not([type="hidden"]), select, textarea, iframe, audio[controls], video[controls], summary, [contenteditable]:not([contenteditable="false"]), [tabindex]'

  /** Takes part in the tab order: not disabled, not inert, rendered, no negative tabindex. */
  function canTakeFocus(node: Element) {
    const index = node.getAttribute('tabindex')
    if (index !== null && Number.parseInt(index, 10) < 0) return false
    if (node.matches(':disabled') || node.closest('[inert]')) return false
    return typeof node.checkVisibility === 'function' ? node.checkVisibility({ visibilityProperty: true }) : true
  }

  function hasFocusableContent() {
    for (const node of host.querySelectorAll(FOCUSABLE)) if (canTakeFocus(node)) return true
    return false
  }

  const overflowing = computed(() => overflowX.value || overflowY.value)
  const focusableContent = shallowRef(false)
  /** The content changed since the last scan. Scans run only while the area overflows. */
  let focusStale = true
  let scanFrame = 0

  function scanFocusable() {
    focusStale = false
    focusableContent.value = hasFocusableContent()
  }

  // Streaming text adds text nodes only: those never change what can take focus, so they're skipped.
  const addsOrRemovesElements = (record: MutationRecord) =>
    record.type === 'attributes' || [...record.addedNodes, ...record.removedNodes].some((node) => node.nodeType === Node.ELEMENT_NODE)

  const mutations = new MutationObserver((records) => {
    if (!records.some(addsOrRemovesElements)) return
    focusStale = true
    if (!overflowing.value || scanFrame) return
    scanFrame = requestAnimationFrame(() => {
      scanFrame = 0
      scanFocusable()
    })
  })
  mutations.observe(host, {
    childList: true,
    subtree: true,
    attributes: true,
    // `class` and `style` too: frameworks show and hide controls with them.
    attributeFilter: ['tabindex', 'disabled', 'href', 'hidden', 'inert', 'contenteditable', 'controls', 'class', 'style'],
  })

  // A scan that waited while the area fit runs as soon as it overflows.
  watch(
    overflowing,
    (on) => {
      if (on && focusStale) scanFocusable()
    },
    { immediate: true, flush: 'sync' },
  )

  let ownTabindex = false
  let warnedName = false
  const needsTabindex = computed(() => overflowing.value && !focusableContent.value)

  /**
   * Drops the tabindex the element added, once it's no longer needed. Never while the host has
   * focus: without its tabindex the host can't keep focus, and focus would fall to the page (WebKit
   * when content gains a link, every engine once the content fits). It waits for the blur instead.
   */
  function dropTabindex() {
    if (!ownTabindex || needsTabindex.value) return
    if (host.matches(':focus')) {
      host.addEventListener('blur', dropTabindex, { once: true, signal })
      return
    }
    host.removeAttribute('tabindex')
    ownTabindex = false
  }

  watch(
    needsTabindex,
    (needed) => {
      if (!needed) return dropTabindex()
      if (!host.hasAttribute('tabindex')) {
        host.setAttribute('tabindex', '0')
        ownTabindex = true
      }
      // Development only: the check and its message drop out of production builds.
      if (import.meta.env.DEV && !warnedName) {
        const named = ['aria-label', 'aria-labelledby', 'title'].some((name) => host.hasAttribute(name)) || !!host.ariaLabelledByElements?.length
        if (!named) {
          warnedName = true
          warn('is focusable because its content overflows and has nothing to focus: name it with aria-label or aria-labelledby.')
        }
      }
    },
    { immediate: true },
  )

  /* ------------------------------------------------------------------ stick to bottom */

  const detached = shallowRef(false)
  /** A pointer or finger is down in the area: pinning waits, so content never moves under it. */
  let holding = false
  /** A smooth jump to the latest is in flight: pinning waits for it to land. */
  let jumping = false
  let jumpTimer: ReturnType<typeof setTimeout> | undefined
  let last = position()

  function setDetached(value: boolean) {
    if (detached.value === value) return
    detached.value = value
    state('detached', value)
    dispatch('detachedchange', { detail: { detached: value } })
  }

  let verifyFrame = 0
  /** Where the last pin landed, until its scroll event arrives. */
  let pinned: number | undefined

  /** Keeps an attached area at the latest content. */
  function pin() {
    if (!props.stickToBottom || detached.value || holding || jumping) return
    const now = position()
    if (now < last - 1 && range() - now > LATEST) {
      // The area moved toward the start and no scroll event said so yet (resize callbacks can
      // run first): that event is on its way and decides. Back at the very start it may also be
      // a DOM move, which resets the offset without any event, so check again two frames later.
      if (now < 1 && !verifyFrame) verifyFrame = requestAnimationFrame(() => (verifyFrame = requestAnimationFrame(verifyReset)))
      return
    }
    if (range() - now > 1) {
      scrollToEdge('end', 'instant')
      pinned = position()
    }
    last = position()
  }

  /** Two frames after an unexplained return to the start: no scroll event came, so it was a reset. */
  function verifyReset() {
    verifyFrame = 0
    if (position() >= 1 || last < 1) return
    last = position()
    pin()
  }

  function settleJump() {
    clearTimeout(jumpTimer)
    if (!jumping) return
    jumping = false
    pin()
  }

  function jump(edge: Edge, behavior: ScrollBehavior) {
    if (props.stickToBottom) setDetached(edge === 'start')
    const distance = edge === 'start' ? position() : range() - position()
    if (behavior === 'smooth' && distance > 1) {
      jumping = edge === 'end'
      clearTimeout(jumpTimer)
      jumpTimer = setTimeout(settleJump, JUMP_TIMEOUT)
    }
    scrollToEdge(edge, distance > 1 ? behavior : 'instant')
  }

  watch(
    () => props.stickToBottom,
    (on) => {
      if (on) {
        last = position()
        pin()
      } else {
        setDetached(false)
        jumping = false
      }
    },
    { immediate: true },
  )

  // Content growing past the end, and a DOM move (which resets the offset with no resize and no
  // scroll event), both take the end sentinel out of view.
  watch(atEnd, (value) => {
    if (!value) pin()
  })

  const release = () => {
    if (!holding) return
    holding = false
    pin()
  }

  host.addEventListener(
    'pointerdown',
    (event) => {
      if (event.pointerType !== 'mouse' || event.button !== 0) return
      holding = true
      addEventListener('pointerup', release, { once: true, signal })
      addEventListener('pointercancel', release, { once: true, signal })
    },
    { signal },
  )
  host.addEventListener('touchstart', () => (holding = true), { passive: true, signal })
  host.addEventListener('touchend', release, { passive: true, signal })
  host.addEventListener('touchcancel', release, { passive: true, signal })

  /* ------------------------------------------------------------------ --jump */

  // `--jump` scrolls to the latest content; `data-to="start"` on the invoker scrolls to the start.
  // Smooth unless the person prefers reduced motion or pressed a key: keyboard-initiated actions
  // don't animate.
  onCommand('--jump', (event) => {
    const edge: Edge = event.source?.getAttribute('data-to') === 'start' ? 'start' : 'end'
    const keyboard = !!event.source?.matches(':focus-visible')
    jump(edge, reducedMotion.value || keyboard ? 'instant' : 'smooth')
  })

  /* ------------------------------------------------------------------ timeline fallback */

  // `--scroll` is a native scroll timeline (documentMechanics). Where scroll-driven animations are
  // missing (Firefox), `animation-timeline` doesn't parse, so an animation opts in to the fallback
  // by repeating its timeline in `--animation-timeline`: those animations are paused and scrubbed
  // from the scroll position instead. Other animations (a `view()` reveal, a `0s` one) are left alone.
  const timelines = typeof CSS !== 'undefined' && CSS.supports('animation-timeline: scroll()')
  const scrubbed = new WeakSet<Animation>()
  const skipped = new WeakSet<Animation>()
  let scrubbing: CSSAnimation[] = []

  /** Whether the animation's target names `--scroll` in `--animation-timeline`, at the animation's place in the list. */
  function optedIn(animation: CSSAnimation, effect: KeyframeEffect, target: Element) {
    const style = getComputedStyle(target, effect.pseudoElement)
    const names = style.animationName.split(',').map((name) => name.trim())
    const lines = style.getPropertyValue('--animation-timeline').split(',')
    // A shorter list repeats, as CSS animation lists do.
    const index = Math.max(0, names.indexOf(animation.animationName))
    return lines[index % lines.length]?.trim() === '--scroll'
  }

  function isScrollBound(animation: Animation): animation is CSSAnimation {
    if (typeof CSSAnimation === 'undefined' || !(animation instanceof CSSAnimation)) return false
    if (scrubbed.has(animation)) return true
    if (skipped.has(animation)) return false
    const effect = animation.effect as KeyframeEffect | null
    const target = effect?.target
    // Animations inside a nested scroll area belong to that area.
    const bound = !!effect && !!target && (target === host || target.parentElement?.closest(host.localName) === host) && optedIn(animation, effect, target)
    if (!bound) skipped.add(animation)
    return bound
  }

  function scrub() {
    if (!scrubbing.length) return
    const max = range()
    const progress = max > 0 ? position() / max : 0
    for (const animation of scrubbing) {
      const timing = animation.effect?.getTiming()
      const iterations = Number(timing?.iterations ?? 1)
      const span = (Number(timing?.duration) || 0) * (Number.isFinite(iterations) ? iterations : 1)
      animation.currentTime = (Number(timing?.delay) || 0) + progress * span
    }
  }

  function collect() {
    if (timelines) return
    scrubbing = host.getAnimations({ subtree: true }).filter(isScrollBound)
    for (const animation of scrubbing) {
      if (scrubbed.has(animation)) continue
      scrubbed.add(animation)
      // A scroll-bound animation's duration is `auto` (0 in time): give it a length to scrub.
      if (!Number(animation.effect?.getTiming().duration)) animation.effect?.updateTiming({ duration: SCRUB_DURATION })
      animation.pause()
    }
    scrub()
  }

  if (!timelines) {
    host.addEventListener('animationstart', collect, { signal })
    watch(children, collect, { immediate: true })
  }

  /* ------------------------------------------------------------------ scroll and size */

  let scrubFrame = 0
  host.addEventListener(
    'scroll',
    () => {
      if (inline.value) {
        const rightToLeft = host.matches(':dir(rtl)')
        if (rightToLeft !== rtl.value) rtl.value = rightToLeft
      }
      const now = position()
      const landed = pinned
      pinned = undefined
      if (props.stickToBottom && landed !== undefined && landed >= 1 && now < 1) {
        // The event of a pin, yet the offset is back at the start: a DOM move resets it without
        // an event of its own. pin() waits for real scrolling before letting go.
        last = landed
        pin()
      } else if (props.stickToBottom) {
        // Reaching the latest content attaches; moving away from it detaches.
        if (range() - now <= LATEST) setDetached(false)
        else if (now < last - 1) setDetached(true)
        last = now
      } else {
        last = now
      }
      if (!timelines && !scrubFrame) {
        scrubFrame = requestAnimationFrame(() => {
          scrubFrame = 0
          scrub()
        })
      }
    },
    { passive: true, signal },
  )
  host.addEventListener(
    'scrollend',
    () => {
      settleJump()
    },
    { signal },
  )

  // Size changes (content arriving, images loading, the area itself resizing) keep an attached
  // area pinned. Resize callbacks run after layout and before paint, so nothing flashes.
  const sizes = new ResizeObserver(() => {
    measureCross()
    pin()
    scrub()
  })
  sizes.observe(host)
  watch(
    children,
    (next, previous = []) => {
      for (const node of previous) if (!next.includes(node)) sizes.unobserve(node)
      for (const node of next) if (!previous.includes(node)) sizes.observe(node)
    },
    { immediate: true },
  )
  watch(
    axis,
    () => {
      measureCross()
      last = position()
    },
    { immediate: true },
  )

  onScopeDispose(() => {
    controller.abort()
    mutations.disconnect()
    sizes.disconnect()
    cancelAnimationFrame(scanFrame)
    cancelAnimationFrame(scrubFrame)
    cancelAnimationFrame(verifyFrame)
    clearTimeout(jumpTimer)
    if (ownTabindex) host.removeAttribute('tabindex')
  })
}
