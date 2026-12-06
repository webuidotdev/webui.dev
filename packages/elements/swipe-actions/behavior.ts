import {
  computed,
  getCurrentScope,
  isFlick,
  keyboardInitiated,
  nearest,
  onScopeDispose,
  settleSpring,
  shallowRef,
  supportsScrollTimelines,
  trackModality,
  useDismiss,
  useElement,
  usePointerDrag,
  useReducedMotion,
  useSnapEngine,
  watch,
  watchEffect,
} from '@ui/core'
import type { SwipeActions, SwipeSide } from './schema'
import {
  ACTION,
  FOCUSABLE,
  MIN_ROOM,
  NO_DRAG,
  SIDES,
  closeOthers,
  fullStop,
  isSide,
  joinGroup,
  sideOf,
  tick,
  watchMoves,
  type GroupMember,
  type Stop,
} from './shared'

/** The behavior: runs once per mount, in an effect scope the element owns (docs/plan.md §3.4). */
export default function behavior() {
  // <swipe-actions>: the host is a horizontal scroll-snap container. Swiping is native scrolling
  // (touch, trackpads, momentum and snapping are the browser's); this component observes where the
  // row comes to rest and adds what the platform lacks: the open side and its events, the full swipe
  // that runs the primary action, `name` groups, outside presses, focus that reveals the actions,
  // Escape, commands, a mouse drag with a spring release, and the scroll-timeline fallback. It renders
  // nothing and writes no attribute on author nodes (docs/contracts/element-api.md §1.1).
  //
  // Order in this file: every piece of reactive state, then the functions, then the watchers and
  // listeners, so no callback can run before the state it reads exists.

  const { host, root, props, state, setVar, dispatch, onCommand, on, part, slotted, warn } = useElement<typeof SwipeActions>()

  /* ================================================================ state */

  const listeners = new AbortController()
  const { signal } = listeners

  const spacers = { leading: part('spacer-leading'), trailing: part('spacer-trailing') }
  const leadingSlot = root.querySelector<HTMLSlotElement>('slot[name="leading"]')

  const assignedLeading = slotted('leading')
  const assignedTrailing = slotted('trailing')
  const assignedContent = slotted()
  const firstElement = (nodes: Element[]) => nodes.find((node): node is HTMLElement => node instanceof HTMLElement) ?? null
  const groups = {
    leading: computed(() => firstElement(assignedLeading.value)),
    trailing: computed(() => firstElement(assignedTrailing.value)),
  }
  const content = computed(() => firstElement(assignedContent.value))

  /** Bumps when `data-primary`, `disabled` or `aria-disabled` change inside the row, which `slotchange` doesn't report. */
  const revision = shallowRef(0)

  /** The action a full swipe on `side` runs: its `data-primary` button, while it can be used. */
  function primaryOf(side: SwipeSide) {
    void revision.value
    const button = groups[side].value?.querySelector<HTMLElement>('[data-primary]')
    return button && !button.matches(':disabled, [aria-disabled="true"]') ? button : null
  }

  /**
   * A side has room for a full swipe while its actions leave enough of the row beside them. Without
   * it (wide actions, large text, a zoomed phone) the full-swipe stop would sit on top of the open
   * one, and opening the side would run its primary action.
   */
  const room = { leading: shallowRef(true), trailing: shallowRef(true) }

  const full = {
    leading: computed(() => props.fullSwipe && room.leading.value && primaryOf('leading') !== null),
    trailing: computed(() => props.fullSwipe && room.trailing.value && primaryOf('trailing') !== null),
  }

  /** The row's resting points in scroll order, each with the element that snaps there. */
  const stops = computed(() => {
    const list: { stop: Stop; el: HTMLElement }[] = []
    if (full.leading.value) list.push({ stop: 'full-leading', el: spacers.leading })
    if (groups.leading.value) list.push({ stop: 'leading', el: groups.leading.value })
    if (content.value) list.push({ stop: 'content', el: content.value })
    if (groups.trailing.value) list.push({ stop: 'trailing', el: groups.trailing.value })
    if (full.trailing.value) list.push({ stop: 'full-trailing', el: spacers.trailing })
    return list
  })
  const targets = computed(() => stops.value.map(({ el }) => el))
  const indexOf = (stop: Stop) => stops.value.findIndex((entry) => entry.stop === stop)

  // The spacers join the row before the engine measures it.
  watch(
    [full.leading, full.trailing],
    ([leading, trailing]) => {
      spacers.leading.hidden = !leading
      spacers.trailing.hidden = !trailing
    },
    { immediate: true, flush: 'sync' },
  )

  // Behavior is here: the leading actions come back into the row (mechanics.css keeps them out of it
  // until now, so the first paint shows the content).
  leadingSlot?.setAttribute('data-mounted', '')

  const engine = useSnapEngine(host, { targets, axis: 'inline' })
  const reduced = useReducedMotion()

  /** The side the row rests on: '' when closed. Changes only when scrolling settles. */
  const settled = shallowRef<'' | SwipeSide>('')
  /** Where a programmatic move is heading. */
  let target: Stop | undefined
  /** The side whose full swipe ran and is still held there (its action was canceled). */
  let committed: SwipeSide | null = null
  /** True while the component writes `open` itself. */
  let syncing = false
  /** A person moved the row since it last came to rest. */
  let swiped = false
  /** The open side was opened by a swipe or a drag. */
  const bySwipe = shallowRef(false)

  // Scrolling.
  const hasScrollEnd = 'onscrollend' in window
  let swiping = false
  let idle: ReturnType<typeof setTimeout> | undefined
  let armedFrame = 0
  let armed = false
  let touching = false
  /** A finger lifted mid-swipe: `armed` holds what it was at the lift until the row rests, so momentum can't arm it. */
  let lifted = false
  /** When the row last scrolled. */
  let scrolledAt = Number.NEGATIVE_INFINITY
  let touchIdle: ReturnType<typeof setTimeout> | undefined

  // Script motion: a mouse drag and its release, or a programmatic glide.
  /** What moves the row while snapping is off. */
  let motion: 'dragging' | 'moving' | null = null
  /** From a mouse drag's start (or a press that caught a glide) until its release has come to rest. */
  const dragging = shallowRef(false)
  /** The scroll position the drag counts from: where the row was when the drag locked, plus dx then. */
  let origin = 0
  let cancelRelease: (() => void) | undefined
  /** A press stopped a release in flight; if no drag follows, the row still has to settle. */
  let interrupted = false
  /** A finger or a wheel caught the row mid-glide: it holds where it was caught, snapping off, until let go. */
  let held: 'touch' | 'wheel' | null = null
  let wheelIdle: ReturnType<typeof setTimeout> | undefined
  /** The content element given `tabindex="-1"`, so keyboard focus can land on it (§1.1). */
  let madeFocusable: HTMLElement | null = null

  const warned = new Set<string>()
  /** Development warnings, once each; callers guard with import.meta.env.DEV so the text isn't shipped. */
  const warnOnce = (message: string) => {
    if (warned.has(message)) return
    warned.add(message)
    warn(message)
  }

  /* ============================================================== functions */

  /** The width of each side's actions, published for the full-swipe room (and for skins). */
  const sizes = { leading: '', trailing: '' }
  function measure() {
    const row = host.clientWidth
    // No layout (a hidden ancestor): keep the last measurements, or a full swipe would lose its
    // room, the resting points would shift, and the row would come back on another side.
    if (!row) return
    for (const side of SIDES) {
      const group = groups[side].value
      const width = group ? group.getBoundingClientRect().width : 0
      room[side].value = row - width >= Math.max(MIN_ROOM, row / 4)
      const size = `${Math.round(width * 100) / 100}px`
      if (sizes[side] === size) continue
      sizes[side] = size
      setVar(side === 'leading' ? '--leading-size' : '--trailing-size', size)
    }
  }

  function stopFor(side: string): Stop | undefined {
    if (side === '') return 'content'
    return isSide(side) && groups[side].value ? side : undefined
  }

  function writeOpen(side: '' | SwipeSide) {
    if (props.open === side && (side !== '' || !host.hasAttribute('open'))) return
    syncing = true
    // null removes the attribute: a closed row has no `open`.
    ;(props as { open: string | null }).open = side || null // explicit: the accessor also takes null
    syncing = false
  }

  interface GoOptions {
    instant?: boolean
  }

  /**
   * Moves the row to `stop`, on DESIGN.md's default spring (a glide with snapping off, so it passes
   * the resting points `scroll-snap-stop` would hold a native smooth scroll at), or at once.
   * Returns false when the row has no such resting point.
   */
  function go(stop: Stop, { instant = false }: GoOptions = {}) {
    const index = indexOf(stop)
    if (index < 0) return false
    stopGlide()
    held = null
    target = stop
    // Leaving a held full swipe: it is over.
    if (committed && stop !== fullStop(committed)) committed = null
    const to = engine.positions()[index]
    const here = host.scrollLeft
    if (instant || reduced.value || to === undefined || Math.abs(to - here) < 0.5) {
      setMotion(null)
      jump(index)
      rest()
      return true
    }
    // Snapping off first, in this task, or the browser would snap the first write back.
    setMotion('moving')
    glide(here, to, 0)
    return true
  }

  /** Moves to resting point `index` at once. The engine marks the scroll event that follows as its own. */
  function jump(index: number) {
    engine.snapTo(index, { instant: true })
  }

  /** The resting point the row is on, or heading to. */
  function currentStop(): Stop {
    return target ?? (committed ? fullStop(committed) : (stopFor(settled.value) ?? 'content'))
  }

  const close = (options?: GoOptions) => go('content', options)

  const isOpen = () => settled.value !== '' || (target !== undefined && target !== 'content')

  /**
   * A full-swipe stop at the same position as its side's actions (no room left beside them) counts
   * as the actions: opening a side must never run its primary action.
   */
  function resolve(index: number, points = engine.positions()) {
    const stop = stops.value[index]?.stop
    const side = sideOf(stop)
    if (!side || stop !== fullStop(side)) return index
    const inner = indexOf(side)
    const [outer, open] = [points[index], points[inner]]
    return outer !== undefined && open !== undefined && Math.abs(outer - open) < 1 ? inner : index
  }

  /** The row came to rest (or a move arrived): the side it rests on, a full swipe, the events. */
  function rest() {
    if (motion || touching) return
    clearTimeout(idle)
    const points = engine.positions()
    const index = resolve(engine.sync(), points)
    const entry = stops.value[index]
    const point = points[index]
    // Not on a resting point yet: a pause mid-swipe (the debounce without scrollend), or a scroll
    // that is still on its way. Its own end comes later.
    if (entry && point !== undefined && Math.abs(point - host.scrollLeft) >= 2) return
    swiping = false
    state('swiping', false)
    target = undefined
    const stop = entry?.stop ?? 'content'
    const side = sideOf(stop)
    if (stop !== 'full-leading' && stop !== 'full-trailing') committed = null
    // Only a release that was armed runs a full swipe (below).
    const wasArmed = armed
    lifted = false
    updateArmed()
    // Opened by a swipe or a drag, as opposed to `open`, a command or focus.
    bySwipe.value = side !== '' && (swiped || (bySwipe.value && side === settled.value))
    swiped = false
    if (side && stop === fullStop(side) && !wasArmed) {
      // Momentum carried an unarmed release past the actions: back to them, nothing runs.
      go(side)
      return
    }
    setSettled(side)
    if (side && stop === fullStop(side)) commit(side)
  }

  function setSettled(side: '' | SwipeSide) {
    const previous = settled.value
    settled.value = side
    writeOpen(side)
    if (side === previous) return
    if (side) closeGroup()
    dispatch('openchange', { detail: { side } })
  }

  /** A full swipe came to rest: the primary action runs, then the row closes unless the handler says no. */
  function commit(side: SwipeSide) {
    if (committed === side) return
    committed = side
    setArmed(true)
    const button = primaryOf(side)
    if (!button) {
      committed = null
      close()
      return
    }
    const detail = { action: button.dataset.action ?? '', reason: 'full-swipe' as const, side, button }
    const proceed = dispatch('action', { detail, cancelable: true })
    if (!proceed || !host.isConnected || committed !== side) return
    // Done: the row comes back. Leaving the full swipe clears the armed state on the way.
    committed = null
    close()
  }

  function setArmed(next: boolean) {
    if (armed === next) return
    armed = next
    state('armed', next)
    // The platform's light tick, where there is one, as a finger crosses into a full swipe.
    if (next && touching) tick()
  }

  /**
   * Armed: a release now would come to rest on a full swipe (past halfway from the actions to the
   * far edge). After a finger lifts, it keeps its value until the row rests (`force` reads it anyway).
   */
  function updateArmed(force = false) {
    if (committed) return setArmed(true)
    if (lifted && !force) return
    const points = engine.positions()
    const here = host.scrollLeft
    let past = false
    for (const side of SIDES) {
      const outer = points[indexOf(fullStop(side))]
      const inner = points[indexOf(side)]
      if (outer === undefined || inner === undefined || outer === inner) continue
      const middle = (outer + inner) / 2
      if ((here - middle) * Math.sign(outer - inner) > 0) past = true
    }
    setArmed(past)
  }

  function scheduleArmed() {
    if (armedFrame) return
    armedFrame = requestAnimationFrame(() => {
      armedFrame = 0
      updateArmed()
    })
  }

  /** Someone started moving the row: programmatic moves stop, and the rest of the group closes. */
  function userStart() {
    target = undefined
    swiped = true
    closeGroup()
  }

  function closeGroup() {
    if (props.name) closeOthers(host.getRootNode(), props.name, member)
  }

  function sideOfNode(node: Node | null): SwipeSide | null {
    for (const side of SIDES) {
      const group = groups[side].value
      if (group && node && group.contains(node)) return side
    }
    return null
  }

  const focusInGroup = () => sideOfNode(document.activeElement) !== null

  /**
   * After the keyboard closes the row, focus goes to the content, never to an action out of view.
   * A row with nothing focusable in it takes focus itself: it gets `tabindex="-1"` (§1.1), which
   * keeps it out of the Tab order.
   */
  function focusContent() {
    const row = content.value
    if (!row) return
    let focusable = row.matches(FOCUSABLE) ? row : row.querySelector<HTMLElement>(FOCUSABLE)
    if (!focusable) {
      if (!row.hasAttribute('tabindex')) {
        row.tabIndex = -1
        madeFocusable = row
      }
      focusable = row
    }
    focusable.focus({ preventScroll: true })
  }

  function focusFirstAction(side: SwipeSide) {
    const group = groups[side].value
    const button = group?.querySelector<HTMLElement>(FOCUSABLE)
    button?.focus({ preventScroll: true })
  }

  /** Runs a clicked action: `action`, then the row closes unless the handler canceled it. */
  function runAction(button: HTMLElement, side: SwipeSide, event: MouseEvent) {
    const detail = { action: button.dataset.action ?? '', reason: 'click' as const, side, button }
    if (!dispatch('action', { detail, cancelable: true }) || !host.isConnected) return
    // A keyboard activation (Enter, Space) reports no clicks: it closes without animating, and
    // focus moves to the content instead of staying on a button that scrolls out of view.
    const keyboard = event.detail === 0
    const hadFocus = focusInGroup()
    close({ instant: keyboard })
    if (keyboard && hadFocus) focusContent()
  }

  /* ------------------------------------------------------------------ glides */

  /**
   * Snapping is off while script moves the row: `dragging` while a mouse holds it, `moving` for a
   * glide (a release, `open`, a command) or while a finger or a wheel holds a caught glide. Null
   * turns it back on.
   */
  function setMotion(next: 'dragging' | 'moving' | null) {
    motion = next
    state('dragging', next === 'dragging')
    state('moving', next === 'moving')
  }

  /** A glide or a drag arrived: snapping comes back on, and the row rests. */
  function settleMotion() {
    cancelRelease = undefined
    interrupted = false
    held = null
    dragging.value = false
    // Armed first: it decides whether the full-swipe room is a snap point once snapping is back.
    updateArmed(true)
    setMotion(null)
    rest()
  }

  /** Stops a glide in flight without settling: another motion takes over from here. */
  function stopGlide() {
    cancelRelease?.()
    cancelRelease = undefined
  }

  /**
   * A finger or a wheel caught the row mid-glide: it stops where it is, without a jump, and snapping
   * stays off so the native scroll carries on from there. `letGo` settles it. False when nothing moves.
   */
  function hold(by: 'touch' | 'wheel') {
    if (!cancelRelease && !held) return false
    stopGlide()
    target = undefined
    held = by
    setMotion('moving')
    return true
  }

  /** The finger lifted or the wheel stopped, and the row stopped scrolling: it glides to a resting point. */
  function letGo() {
    if (!held || (held === 'touch' && touching)) return
    // Still moving (momentum): its end comes later.
    if (performance.now() - scrolledAt < 100) {
      clearTimeout(wheelIdle)
      wheelIdle = setTimeout(letGo, 100)
      return
    }
    held = null
    release(0, true)
  }

  /**
   * Scrolls from `from` to `to` on DESIGN.md's default spring (perceptual 0.4 s, no bounce) that
   * starts at `velocity` (px/ms), with snapping off (`:state(moving)` or `:state(dragging)`).
   */
  function glide(from: number, to: number, velocity: number) {
    const run = settleSpring(from, to, { velocity, restDelta: 1, restSpeed: 0.06 }, (value) => {
      host.scrollLeft = value
      if (value !== to) scheduleArmed()
    })
    const stop = () => run.stop()
    cancelRelease = stop
    void run.done.then((arrived) => {
      if (arrived && cancelRelease === stop) settleMotion()
    })
  }

  /**
   * Where a released drag comes to rest. A slow release goes to the nearest resting point; a flick
   * goes to the next one the way it was thrown, one step at a time, like `scroll-snap-stop: always`
   * for touch: from closed it opens the actions. Only a release that is armed (past halfway through
   * the full-swipe room) reaches a full swipe, however fast it was.
   */
  function release(pointerVelocity: number, canceled: boolean) {
    const points = engine.positions()
    if (!points.length) return settleMotion()
    // Snapping stays off for the glide; the cursor lets go of the row.
    setMotion('moving')
    const here = host.scrollLeft
    updateArmed()
    let next = resolve(nearest(points, here), points)
    // Content moves with the pointer, so the scroll position moves against it.
    const direction = Math.sign(-pointerVelocity)
    if (!canceled && direction !== 0 && isFlick(pointerVelocity)) {
      let best = Infinity
      points.forEach((point, i) => {
        const ahead = (point - here) * direction
        if (ahead > 0.5 && ahead < best) {
          best = ahead
          next = i
        }
      })
    }
    // A full swipe runs only from an armed release; anything short of that stops at the actions.
    const stop = stops.value[next]?.stop
    const side = sideOf(stop)
    if (side && stop === fullStop(side) && !armed) next = indexOf(side)
    const to = points[next] ?? here
    if (Math.abs(to - here) < 0.5) {
      host.scrollLeft = to
      return settleMotion()
    }
    // Reduced motion keeps the glide, gentler: the same no-bounce spring without the throw's speed.
    glide(here, to, reduced.value ? 0 : -pointerVelocity)
  }

  /* ================================================================ groups */

  const member: GroupMember = {
    host,
    close: () => {
      if (isOpen()) close()
    },
  }

  watch(
    () => props.name,
    (name, _, onCleanup) => {
      if (!name) return
      onCleanup(joinGroup(host.getRootNode(), name, member))
    },
    { immediate: true },
  )

  /* ============================================================== geometry */

  measure()
  let laidOut = host.clientWidth > 0
  const resize = new ResizeObserver(() => {
    measure()
    // A row without layout (a hidden ancestor, `hidden` on its list item) loses its scroll
    // position. Back on the page, put it on the side it rests on before the browser's own
    // re-snap is read as a swipe.
    const now = host.clientWidth > 0
    if (now && !laidOut) go(currentStop(), { instant: true })
    laidOut = now
  })
  watch(
    [groups.leading, groups.trailing],
    (list) => {
      resize.disconnect()
      // The row too: the room a full swipe needs is a share of its width.
      resize.observe(host)
      for (const group of list) if (group) resize.observe(group)
      measure()
    },
    { immediate: true },
  )

  // The first paint shows the side `open` names, or the content, without animating.
  {
    const initial = stopFor(props.open) ?? 'content'
    const index = indexOf(initial)
    if (index >= 0) jump(index)
    settled.value = sideOf(initial)
    writeOpen(settled.value)
  }

  trackModality()

  // Actions or content added or removed later: the row stays on the side it rests on.
  watch(
    stops,
    () => {
      measure()
      if (committed && indexOf(fullStop(committed)) < 0) committed = null
      const index = indexOf(target ?? currentStop())
      target = undefined
      // A glide in flight was aimed at the old layout: the row jumps to where it was going.
      if (motion === 'moving') {
        stopGlide()
        held = null
        dragging.value = false
        setMotion(null)
      }
      if (index >= 0 && !motion) jump(index)
      rest()
    },
    { flush: 'post' },
  )

  watchEffect(() => {
    state('open-leading', settled.value === 'leading')
    state('open-trailing', settled.value === 'trailing')
  })

  const attributes = new MutationObserver(() => revision.value++)
  attributes.observe(host, { subtree: true, attributes: true, attributeFilter: ['data-primary', 'disabled', 'aria-disabled'] })

  const tree = host.getRootNode()
  if (tree instanceof Document || tree instanceof ShadowRoot) {
    onScopeDispose(
      watchMoves(tree, host, () => {
        if (motion || !host.isConnected) return
        const index = indexOf(currentStop())
        if (index >= 0) jump(index)
      }),
    )
  }

  /* ================================================================ open */

  // `open` set from outside (property or attribute) moves the row; an unusable value reads back as
  // the side the row rests on. Synchronous, so the component's own writes (`syncing`) are told apart.
  watch(
    () => props.open,
    (value) => {
      if (syncing) return
      const stop = stopFor(value)
      if (!stop) {
        writeOpen(settled.value)
        return
      }
      // Already there, or held on that side's full swipe.
      if (value === sideOf(currentStop())) return
      go(stop)
    },
    { flush: 'sync' },
  )

  onCommand('--open', (event) => {
    const source = event.source
    const requested = source?.getAttribute('data-side')
    const side: SwipeSide | undefined = isSide(requested)
      ? requested
      : groups.trailing.value
        ? 'trailing'
        : groups.leading.value
          ? 'leading'
          : undefined
    if (!side || !groups[side].value) {
      if (import.meta.env.DEV) warnOnce(`--open found no ${requested ?? 'trailing'} actions to show: add <div slot="${requested ?? 'trailing'}">`)
      return
    }
    const keyboard = keyboardInitiated()
    go(side, { instant: keyboard })
    // A "show actions" button inside the row hands the keyboard straight to them.
    if (keyboard && source && host.contains(source)) focusFirstAction(side)
  })

  onCommand('--close', () => {
    const hadFocus = focusInGroup()
    const keyboard = keyboardInitiated()
    close({ instant: keyboard })
    if (keyboard && hadFocus) focusContent()
  })

  // Keyboard focus that reached an action before behavior mounted (a skip link, a screen reader, fast
  // tabbing after load): the row shows that side, as it would have on focus.
  {
    const focused = document.activeElement
    const side = sideOfNode(focused)
    if (side && (focused?.matches(':focus-visible') || keyboardInitiated())) go(side, { instant: true })
  }

  /* ============================================================== scrolling */

  host.addEventListener(
    'scroll',
    () => {
      // The engine's own scroll (an instant jump's echo, a re-snap after a resize): nobody is swiping.
      const source = engine.source()
      if (source === 'engine' && !motion) return
      scrolledAt = performance.now()
      if (!swiping) {
        swiping = true
        state('swiping', true)
      }
      // A finger, a trackpad or a press on the row moved it (the engine attributes the scroll; a drag
      // says so itself). A glide of the row's own is not a swipe, even right after a press on a button
      // in it, unless a finger or a wheel caught it. Anything else is script or layout: a resize
      // re-snapping the row must not close the rest of its group.
      if (!swiped && source === 'user' && (motion !== 'moving' || held)) userStart()
      scheduleArmed()
      if (hasScrollEnd) return
      clearTimeout(idle)
      idle = setTimeout(scrollEnded, 150)
    },
    { passive: true, signal },
  )
  /** Scrolling stopped: a held row glides to a resting point once nothing holds it, any other rests. */
  function scrollEnded() {
    if (!held) return rest()
    if (held === 'touch' && !touching) letGo()
  }
  if (hasScrollEnd) host.addEventListener('scrollend', scrollEnded, { signal })

  // A finger on the row: nothing counts as resting until it lifts, and the armed tick can play.
  host.addEventListener(
    'touchstart',
    () => {
      touching = true
      lifted = false
      clearTimeout(touchIdle)
      hold('touch')
      target = undefined
    },
    { passive: true, signal },
  )
  for (const type of ['touchend', 'touchcancel'] as const) {
    host.addEventListener(
      type,
      (event) => {
        if (event.touches.length) return
        touching = false
        // Momentum from here on can't arm the row: the lift decided.
        if (swiping || held) lifted = true
        // A tap, or a swipe that ended exactly on a resting point, sends no more scroll events.
        clearTimeout(touchIdle)
        touchIdle = setTimeout(() => {
          if (held) letGo()
          else if (swiping) rest()
          else updateArmed()
        }, 150)
      },
      { passive: true, signal },
    )
  }
  host.addEventListener(
    'wheel',
    (event) => {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY) && !event.shiftKey) return
      target = undefined
      // Caught mid-glide: the row holds, the wheel scrolls it on, and it settles once the wheel stops.
      if (!hold('wheel') || held !== 'wheel') return
      clearTimeout(wheelIdle)
      wheelIdle = setTimeout(letGo, 150)
    },
    { passive: true, signal },
  )

  /* ============================================================== dismissal */

  // A press outside closes the open row (touch waits for the finger to lift, so scrolling past it
  // doesn't count). Escape is handled on the row itself, below, so it never reaches past a menu.
  useDismiss(host, {
    enabled: () => settled.value !== '',
    escape: false,
    closeWatcher: false,
    onDismiss: (reason) => {
      if (reason === 'outside') close()
    },
  })

  // Scrolling the list closes a row that was swiped open, as in native lists. A row opened by `open`,
  // a command or focus stays: it was opened on purpose, and revealing a focused action may scroll the page.
  watch(bySwipe, (swipedOpen, _, onCleanup) => {
    if (!swipedOpen) return
    const onScroll = (event: Event) => {
      const scroller = event.target
      // Focus on an action: moving to it may scroll the page, and it must stay in view.
      if (scroller === host || focusInGroup()) return
      if (scroller instanceof Document || (scroller instanceof Element && scroller.contains(host))) close()
    }
    document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    onCleanup(() => document.removeEventListener('scroll', onScroll, { capture: true }))
  })

  /* ================================================================ presses */

  host.addEventListener(
    'click',
    (event) => {
      const node = event.target as Node
      const side = sideOfNode(node)
      if (side) {
        const group = groups[side].value
        const button = (node instanceof Element ? node : node.parentElement)?.closest<HTMLElement>(ACTION)
        if (!button || !group?.contains(button) || button === group) return
        if (button.matches(':disabled, [aria-disabled="true"]')) return
        // The button's own listeners ran first: one that canceled the click cancels the action.
        if (event.defaultPrevented) return
        runAction(button, side, event)
        return
      }
    },
    { signal },
  )

  // A tap on the content of an open row closes it, and does nothing else (the link isn't followed),
  // as in the native lists. The menu button still opens its menu. The keyboard never gets here:
  // focus on the content has already closed the row.
  host.addEventListener(
    'click',
    (event) => {
      if (dragging.value || settled.value === '' || event.detail === 0) return
      const row = content.value
      const node = event.target as Node
      if (!row || !row.contains(node)) return
      close()
      const element = node instanceof Element ? node : node.parentElement
      if (element?.closest('[data-part="menu-button"]')) return
      event.preventDefault()
      event.stopPropagation()
    },
    { capture: true, signal },
  )

  /* ================================================================ keyboard */

  // WCAG 2.5.7: every action stays reachable without a swipe. Keyboard focus on an action shows its
  // side, and focus on the content closes the row; neither animates (DESIGN.md).
  host.addEventListener(
    'focusin',
    (event) => {
      const node = event.target
      // Keyboard focus only: a pointer press that focuses a button or a link leaves the row alone.
      if (!(node instanceof Element) || !(node.matches(':focus-visible') || keyboardInitiated())) return
      const side = sideOfNode(node)
      if (side) {
        if (settled.value !== side || target !== undefined || committed) go(side, { instant: true })
      } else if (isOpen()) {
        go('content', { instant: true })
      }
    },
    { signal },
  )

  // Tabbing out of an open row closes it behind you.
  host.addEventListener(
    'focusout',
    (event) => {
      const next = event.relatedTarget
      if (!(next instanceof Node) || host.contains(next) || !keyboardInitiated() || !isOpen()) return
      close({ instant: true })
    },
    { signal },
  )

  on('keydown', (event) => {
    const key = event as KeyboardEvent
    if (key.key !== 'Escape' || key.defaultPrevented || key.isComposing || !isOpen()) return
    // Escape inside a menu or dialog that lives in the row belongs to that layer.
    const node = key.target instanceof Element ? key.target : null
    const layer = node?.closest('[popover], dialog')
    if (layer && host.contains(layer)) return
    key.preventDefault()
    const hadFocus = focusInGroup()
    close({ instant: true })
    if (hadFocus) focusContent()
  })

  /* ============================================================== mouse drag */

  // Touch and trackpads scroll natively. A mouse drags the row 1:1 with snapping off; the release
  // glides on a spring that starts at the pointer's velocity, so the drag and the snap have no seam.

  // Registered before the drag controller, so a press stops a release before the drag reads the row.
  host.addEventListener(
    'pointerdown',
    (event) => {
      if (!cancelRelease) return
      // A finger is handled by touchstart, which follows.
      if (event.pointerType === 'touch') return
      const mouse = event.pointerType === 'mouse' && event.button === 0
      // A pen catches the row and it settles from where it is.
      if (!mouse) {
        stopGlide()
        return release(0, true)
      }
      // A mouse press grabs the row mid-glide, as a finger stops a moving list: it holds still under
      // the pointer, and a drag carries on from there.
      stopGlide()
      target = undefined
      held = null
      setMotion('dragging')
      dragging.value = true
      interrupted = true
    },
    { signal },
  )

  for (const type of ['pointerup', 'pointercancel'] as const) {
    addEventListener(
      type,
      () => {
        // The press that stopped a release never became a drag: settle from where it stopped.
        if (interrupted && !drag.dragging.value) release(0, true)
      },
      { signal },
    )
  }

  const drag = usePointerDrag(host, {
    axis: 'x',
    scroll: host,
    filter: (event) => event.pointerType === 'mouse' && !(event.target instanceof Element && event.target.closest(NO_DRAG)),
    onStart: ({ dx }) => {
      // The row follows the mouse from where it is when the drag locks.
      origin = host.scrollLeft + dx
      interrupted = false
      // Before the first scrollLeft write, in the same task, so snapping is already off.
      stopGlide()
      held = null
      clearTimeout(wheelIdle)
      setMotion('dragging')
      dragging.value = true
      userStart()
      // A release outside the window may never send pointerup: the first move with no button held
      // ends the drag instead of following the mouse.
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
    onEnd: ({ velocity, canceled }) => release(velocity.x, canceled),
  })

  /* =========================================================== timeline fallback */

  // Skins bind keyframes to the `--swipe` scroll timeline to reveal the actions as the row opens.
  // Where scroll-driven animations are missing (Firefox), the CSS animations inside the action groups
  // are scrubbed from the row's scroll progress instead. The scrubber runs on Motion, so it loads only
  // once a group has a CSS animation.
  if (!supportsScrollTimelines()) {
    const scope = getCurrentScope()
    let loading: Promise<unknown> | undefined
    const activate = () => {
      if (loading) return
      const found = SIDES.some((side) =>
        groups[side].value?.getAnimations({ subtree: true }).some((animation) => !Number(animation.effect?.getTiming().duration)),
      )
      if (!found) return
      loading = import('./timeline').then(({ scrubGroups }) => {
        if (scope?.active) scope.run(() => scrubGroups(host, [groups.leading, groups.trailing]))
      })
    }
    watch([groups.leading, groups.trailing], activate, { immediate: true })
    host.addEventListener('animationstart', activate, { signal })
  }

  /* ================================================================ checks */

  if (import.meta.env.DEV) {
    queueMicrotask(() => {
      if (assignedContent.value.filter((node) => node instanceof HTMLElement).length > 1) {
        warnOnce('put the row in one element: only the first child without a slot is the content')
      }
      for (const side of SIDES) {
        const group = groups[side].value
        if (!group) continue
        for (const button of group.querySelectorAll<HTMLElement>(ACTION)) {
          if (!button.dataset.action) warnOnce(`name every action with data-action: the \`action\` event reports it (${side})`)
        }
      }
    })
  }

  /* ================================================================ teardown */

  onScopeDispose(() => {
    listeners.abort()
    stopGlide()
    clearTimeout(idle)
    clearTimeout(touchIdle)
    clearTimeout(wheelIdle)
    // The tabindex the row was given for focus goes, unless focus is on it now.
    if (madeFocusable && document.activeElement !== madeFocusable) madeFocusable.removeAttribute('tabindex')
    cancelAnimationFrame(armedFrame)
    resize.disconnect()
    attributes.disconnect()
    leadingSlot?.removeAttribute('data-mounted')
    spacers.leading.hidden = true
    spacers.trailing.hidden = true
  })
}
