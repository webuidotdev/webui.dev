import {
  COMMIT_VELOCITY,
  computed,
  type DragEndInfo,
  type DragInfo,
  effectScope,
  nextTick,
  onScopeDispose,
  rubberband,
  shallowRef,
  useDismiss,
  useElement,
  useKeyboardInset,
  useLiveRegion,
  usePointerDrag,
  useReducedMotion,
  useSnapEngine,
  useStrings,
  useViewTransition,
  watch,
} from '@ui/core'
import * as en from '@ui/core/strings/en/sheet-view'
import { parseDetents } from './detents'
import {
  animateValue,
  cubicBezier,
  parseCubicBezier,
  parseTime,
  SPRING_DEFAULT,
  SPRING_RELEASE,
  type Run,
  type SpringConfig,
  type TweenOptions,
} from './physics'
import type { SheetSide, SheetView } from './schema'
import { layersAbove, markOpen } from './top-layer'

/** The behavior: runs once per mount, in an effect scope the element owns (docs/plan.md §3.4). */
export default function behavior() {
  // Behavior of <sheet-view>. The element lives inside the author's <dialog> or [popover] (the
  // container) and turns it into a sheet: the host is a scroll-snap viewport whose snap markers are
  // the detents, so touch, wheel and trackpad move the sheet natively. This component adds what the
  // platform can't: the enter and exit motion, mouse drags, the animated close paths, the handle,
  // commands, nesting and the keyboard inset. It writes on author nodes only what the contract
  // allows (ARIA on the handle and invokers, `id` for a morph) and never `class` or `style`.

  /** What moved the sheet: only interactions fire `detentchange`, property writes and opening don't. */
  type Cause = 'open' | 'property' | 'gesture' | 'command' | 'handle' | 'dismiss'

  interface ReleaseMotion {
    spring: SpringConfig
    /** Scroll units per millisecond. */
    velocity: number
  }

  interface MoveOptions {
    cause: Cause
    /** The closing move: faster than the enter. */
    exit?: boolean
    /** A spring from a mouse release instead of the drawer curve. */
    motion?: ReleaseMotion
    /** Jump, as keyboard-initiated moves do. */
    instant?: boolean
  }

  const SIDES: readonly SheetSide[] = ['bottom', 'top', 'start', 'end']
  /** --ease-drawer and --duration-sheet, used when the tokens are not loaded. */
  const DRAWER = cubicBezier(0.32, 0.72, 0, 1)
  const SHEET_DURATION = 500
  const EXIT_FACTOR = 0.75
  /** A mouse press here selects, scrubs or scrolls something else: it never drags the sheet. */
  const NO_DRAG = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), video, audio, iframe'

  const { host, props, state, setVar, hostStyle, dispatch, onCommand, slotted, part, warn } = useElement<typeof SheetView>()

  const children = slotted()
  const panel = computed(() => (children.value.find((node) => node instanceof HTMLElement) as HTMLElement | undefined) ?? null)
  const parent = host.parentElement

  if (parent instanceof HTMLDialogElement || parent?.hasAttribute('popover')) {
    if (parent.childElementCount > 1) warn('should be the only child of its container: put the rest of the content in the panel')
    setup(parent)
  } else warn('needs a parent <dialog> or [popover]: <dialog><sheet-view><article>…</article></sheet-view></dialog>')

  function setup(container: HTMLElement) {
    registerProgress()
    const dialog = container instanceof HTMLDialogElement ? container : null
    const shield = host.shadowRoot!.querySelector('[data-shield]') as HTMLElement
    const track = part('track')
    const reduced = useReducedMotion()
    const keyboard = useKeyboardInset()
    const live = useLiveRegion()
    const t = useStrings({ resizeSheet: en.resizeSheet })
    const transitions = useViewTransition()
    const listeners = new AbortController()
    const { signal } = listeners
    onScopeDispose(() => listeners.abort())

    /* ------------------------------------------------------------------ state */

    const opened = shallowRef(false)
    const exiting = shallowRef(false)
    /** Marker index the sheet rests on: 0 is closed, 1… are the detents. -1 while closed. */
    let committed = -1
    let cause: Cause = 'open'
    let run: Run | undefined
    let animating = false
    let pointerDragging = false
    let touching = false
    let lastScroll = 0
    let morphing = false
    /** The invoker the sheet morphed out of, to morph back into when it closes. */
    let morphedFrom: Element | null = null
    /** The `detent` attribute when the sheet opened: restored when it closes. */
    let openingDetent: string | null = null
    /** The invoker and command of the current task, for a morph and for `close` return values. */
    let recentCommand: { command: string; source: Element | null } | undefined
    /** `request-close` return value and a mouse release's spring, handed to the cancel that follows. */
    let pendingValue: string | undefined
    let pendingMotion: ReleaseMotion | undefined
    /** The scroll-driven effects fallback, once loaded (engines without scroll timelines). */
    let fallback: { refresh(): void } | undefined

    /* ------------------------------------------------------------ side and axis */

    const side = computed<SheetSide>(() => (SIDES.includes(props.side) ? props.side : 'bottom'))
    const inline = computed(() => side.value === 'start' || side.value === 'end')

    /** Snapping is off while this component moves the sheet itself (animations, mouse drags). */
    function snapping(on: boolean) {
      hostStyle('scroll-snap-type', on ? `${inline.value ? 'x' : 'y'} mandatory` : 'none')
    }

    watch(
      side,
      (value) => {
        for (const name of SIDES) state(`side-${name}`, name === value)
        snapping(!animating && !pointerDragging)
      },
      { immediate: true },
    )

    /* -------------------------------------------------------------- progress */

    // The container's --sheet-progress, which its ::backdrop follows: a Web Animation on a
    // ScrollTimeline of this host. Not a CSS animation on a named timeline: WebKit left the
    // container's `animation-timeline` unresolved through `timeline-scope` (CI, 29 Nov 2026), and a
    // timeline object can't be confused with a nested sheet's. Without ScrollTimeline (Firefox
    // before 159) it stays paused and the fallback sets its time from the scroll position.
    const progress = shallowRef<Animation>()
    watch(
      side,
      (value, _, onCleanup) => {
        const from = value === 'top' || value === 'start' ? 1 : 0
        const timeline = typeof ScrollTimeline === 'function' ? new ScrollTimeline({ source: host, axis: inline.value ? 'inline' : 'block' }) : undefined
        const animation = container.animate({ '--sheet-progress': [from, 1 - from] }, { id: 'sheet-progress', timeline, duration: timeline ? 'auto' : PROGRESS_SPAN, fill: 'both' })
        if (!timeline) animation.pause()
        progress.value = animation
        onCleanup(() => animation.cancel())
      },
      { immediate: true },
    )

    /* --------------------------------------------------------------- detents */

    const detents = computed(() =>
      parseDetents(props.detents, inline.value ? 'i' : 'b', (token) =>
        warn(`ignores the detent "${token}": use content, medium, large, a length or a percentage`),
      ),
    )
    /** Snap markers in the track: the closed position first, then one per detent. Our own nodes. */
    const markers = shallowRef<HTMLElement[]>([])

    function marker(name: string, offset: string) {
      const node = document.createElement('div')
      node.dataset.marker = name
      node.style.setProperty('--detent', offset)
      return node
    }

    watch(
      detents,
      (list, previous) => {
        const restingName = previous && committed > 0 ? previous[committed - 1]?.name : undefined
        const nodes = [marker('closed', '0px'), ...list.map((detent) => marker(detent.name, detent.offset))]
        track.replaceChildren(...nodes)
        markers.value = nodes
        if (!opened.value || committed <= 0) return
        const index = detentIndex(restingName)
        committed = index > 0 ? index : openingIndex()
        const name = list[committed - 1]?.name
        if (name) props.detent = name
        // After this flush: a new side also swaps the snap engine for the other axis.
        void nextTick(() => {
          if (!opened.value) return
          hold()
          syncControls()
        })
      },
      { immediate: true },
    )

    /** Marker index of a detent given by name or by index in the list; -1 when unknown. */
    function detentIndex(value: string | null | undefined) {
      if (value === null || value === undefined || value === '') return -1
      const list = detents.value
      const byName = list.findIndex((detent) => detent.name === value || detent.name === value.toLowerCase())
      if (byName >= 0) return byName + 1
      if (/^\d+$/.test(value) && Number(value) < list.length) return Number(value) + 1
      return -1
    }

    const openingIndex = () => Math.max(detentIndex(props.detent), 1)

    /* ------------------------------------------------ snap engine and mouse drag */

    let engine!: ReturnType<typeof useSnapEngine>
    let drag!: ReturnType<typeof usePointerDrag>

    watch(
      inline,
      (isInline, _, onCleanup) => {
        const scope = effectScope()
        scope.run(() => {
          // Re-snapping on resize is done here (hold): only to the committed detent, never mid-gesture.
          engine = useSnapEngine(host, { targets: markers, axis: isInline ? 'inline' : 'block', resnapOnResize: false })
          drag = usePointerDrag(panel, {
            axis: isInline ? 'x' : 'y',
            scroll: host,
            filter: canDrag,
            onStart: dragStart,
            onMove: dragMove,
            onEnd: dragEnd,
          })
        })
        onCleanup(() => scope.stop())
      },
      { immediate: true },
    )

    const current = () => (inline.value ? host.scrollLeft : host.scrollTop)
    const positions = () => engine.positions()
    /** How much of the panel shows at marker `index`. */
    const sizeOf = (points: readonly number[], index: number) => Math.abs((points[index] ?? 0) - (points[0] ?? 0))
    const detentIndices = () => detents.value.map((_, index) => index + 1)

    /** The last position this component scrolled to: the scroll event it causes is not the user's. */
    let placed = Number.NaN

    function scrollToPosition(value: number) {
      host.scrollTo(inline.value ? { left: value, behavior: 'instant' } : { top: value, behavior: 'instant' })
      placed = current()
    }

    function atClosed() {
      const closed = positions()[0]
      return closed !== undefined && Math.abs(current() - closed) < 1
    }

    /** Detent marker indices from the smallest to the largest (list order breaks ties). */
    function ordered(points = positions()) {
      return detentIndices().toSorted((a, b) => sizeOf(points, a) - sizeOf(points, b))
    }

    function nearestOf(points: readonly number[], candidates: readonly number[], position: number) {
      let best = candidates[0] ?? 1
      for (const index of candidates) {
        if (Math.abs((points[index] ?? 0) - position) < Math.abs((points[best] ?? 0) - position)) best = index
      }
      return best
    }

    /** The detent the sheet rests on, or the one nearest to where it is. */
    function restingIndex(points = positions()) {
      return committed > 0 ? committed : nearestOf(points, detentIndices(), current())
    }

    /* -------------------------------------------------------------- motion */

    let instantFrame = 0
    /** `instant` for two frames: skins skip their transitions while the sheet jumps. */
    function flashInstant() {
      state('instant', true)
      cancelAnimationFrame(instantFrame)
      instantFrame = requestAnimationFrame(() => {
        instantFrame = requestAnimationFrame(() => {
          instantFrame = 0
          state('instant', false)
        })
      })
    }
    onScopeDispose(() => cancelAnimationFrame(instantFrame))

    /** The drawer curve and duration, from the tokens when they are loaded. */
    function tween(exit: boolean): TweenOptions {
      const style = getComputedStyle(host)
      const duration = parseTime(style.getPropertyValue('--duration-sheet')) ?? SHEET_DURATION
      const factor = Number.parseFloat(style.getPropertyValue('--duration-exit-factor'))
      const ease = parseCubicBezier(style.getPropertyValue('--ease-drawer')) ?? DRAWER
      return { duration: exit ? duration * (Number.isFinite(factor) ? factor : EXIT_FACTOR) : duration, ease }
    }

    function stopAnimation() {
      const active = run
      if (!active) return
      run = undefined
      animating = false
      active.stop()
      snapping(true)
    }
    onScopeDispose(stopAnimation)

    /** The user takes over while the sheet moves on its own: it follows them, and stays open. */
    function interrupt() {
      stopAnimation()
      exiting.value = false
      state('ending', false)
    }

    /**
     * Moves the sheet to marker `index`: the drawer curve, a spring after a mouse release, or a
     * jump under reduced motion (a mouse release still springs, without bounce) and for
     * keyboard-initiated moves. Resolves `true` on arrival.
     */
    function moveTo(index: number, { cause: why, exit = false, motion, instant = false }: MoveOptions): Promise<boolean> {
      stopAnimation()
      const points = positions()
      const target = points[index]
      if (target === undefined) return Promise.resolve(false)
      cause = why
      state('snapped', false)
      const from = current()
      if (instant || (reduced.value && !motion) || (Math.abs(target - from) < 1 && !motion?.velocity)) {
        flashInstant()
        snapping(false)
        scrollToPosition(target)
        snapping(true)
        return Promise.resolve(arrive(index))
      }
      animating = true
      snapping(false)
      const options = motion ? { ...motion.spring, velocity: motion.velocity } : tween(exit)
      // A spring's overshoot past either end of the scroll range is clamped by the browser. Past
      // the closed end the sheet is already out of sight: it arrives there. Past the open end the
      // overshoot moves the panel instead (the bounce), so the sheet never stops dead.
      const openward = Math.sign((points[ordered(points).at(-1) ?? 1] ?? 0) - (points[0] ?? 0)) || 1
      const active = animateValue(from, target, options, (value) => {
        scrollToPosition(value)
        if (!motion) return
        const clamped = (value - current()) * openward
        if (index === 0 && clamped < -0.5) active.finish()
        else if (index > 0) setBounce(clamped > 0.5 ? clamped : 0)
      })
      run = active
      return active.done.then((arrived) => {
        cancelBounce()
        if (run !== active) return false
        run = undefined
        animating = false
        snapping(true)
        return arrived && arrive(index)
      })
    }

    function arrive(index: number) {
      engine.sync()
      if (index > 0) settle(index, cause)
      return true
    }

    /* --------------------------------------------------------- resting state */

    /** The sheet came to rest on marker `index`. */
    function settle(index: number, why: Cause) {
      if (!opened.value || animating || pointerDragging || touching || exiting.value) return
      if (index <= 0) {
        reachedClosed()
        return
      }
      state('snapped', true)
      if (index === committed) return
      const previous = committed
      committed = index
      const detent = detents.value[index - 1]
      if (detent) props.detent = detent.name
      publishHeight()
      syncControls()
      if (detent && previous > 0 && why !== 'property' && why !== 'open') {
        dispatch('detentchange', { detail: { detent: detent.name, index: index - 1 } })
      }
    }

    /** Scrolling (touch, wheel, keyboard focus, snap) ended: read where the sheet rests. */
    function settled() {
      if (!opened.value || animating || pointerDragging || touching || exiting.value) return
      settle(engine.sync(), 'gesture')
    }

    function publishHeight() {
      if (committed <= 0) return
      const size = Math.round(sizeOf(positions(), committed))
      setVar('--detent-height', `${size}px`)
      publishClearance(size)
    }

    /*
     * A non-modal sheet leaves the page usable, so it must not hide what gets focus there
     * (WCAG 2.4.11): the page's scroll padding keeps focused content clear of the sheet. A
     * document-level adopted sheet in the mechanics layer (the page scrolls at the root, outside
     * this shadow tree), rebuilt with replaceSync (contract §3.9). Drawers cover no scrolled edge.
     */
    const clearance = typeof CSSStyleSheet === 'function' ? new CSSStyleSheet() : null
    function publishClearance(size: number) {
      if (!clearance) return
      const nonModal = isPopoverShown() ? popoverState() === 'manual' : !!dialog && !dialog.matches(':modal')
      const adopted = document.adoptedStyleSheets.includes(clearance)
      if (!opened.value || !nonModal || inline.value || size <= 0) {
        if (adopted) document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => sheet !== clearance)
        return
      }
      const edge = side.value === 'top' ? 'start' : 'end'
      clearance.replaceSync(`@layer ui.mechanics { :root { scroll-padding-block-${edge}: ${size}px; } }`)
      if (!adopted) document.adoptedStyleSheets = [...document.adoptedStyleSheets, clearance]
    }
    onScopeDispose(() => publishClearance(0))

    /** Keeps the committed detent when the geometry changes: the keyboard, a rotation, new content. */
    function hold() {
      if (committed <= 0) return
      const target = positions()[committed]
      if (target !== undefined && Math.abs(target - current()) >= 1) {
        flashInstant()
        scrollToPosition(target)
      }
      publishHeight()
    }

    function reachedClosed() {
      if (!props.dismissible) {
        void moveTo(ordered()[0] ?? 1, { cause: 'gesture' })
        return
      }
      requestDismiss()
    }

    /** Back to where it rested: the app kept the container open, or a swipe fell short. */
    function returnToRest() {
      const points = positions()
      const target = committed > 0 ? committed : (ordered(points)[0] ?? 1)
      if (Math.abs((points[target] ?? 0) - current()) >= 1) void moveTo(target, { cause: 'gesture' })
      else settle(target, 'gesture')
    }

    /* ------------------------------------------------------------ container */

    function isPopoverShown() {
      try {
        return container.matches(':popover-open')
      } catch {
        return false
      }
    }

    const isDialogShown = () => !!dialog?.open && !isPopoverShown()
    const isShown = () => isDialogShown() || isPopoverShown()

    function popoverState() {
      const value = (container.getAttribute('popover') ?? '').toLowerCase()
      return value === '' || value === 'auto' ? 'auto' : value === 'hint' ? 'hint' : 'manual'
    }

    function closedBy() {
      const value = (dialog?.getAttribute('closedby') ?? '').toLowerCase()
      if (value === 'any' || value === 'closerequest' || value === 'none') return value
      return dialog?.matches(':modal') ? 'closerequest' : 'none'
    }

    /** Escape and other close requests may close the container. */
    const allowsCloseRequest = () => (isPopoverShown() ? popoverState() !== 'manual' : closedBy() !== 'none')
    /** A press outside the panel may close the container, as `closedby="any"` or an auto popover do. */
    const allowsLightDismiss = () => (isPopoverShown() ? popoverState() !== 'manual' : closedBy() === 'any')

    function syncOpen() {
      const shown = isShown()
      if (shown && !opened.value) onShown()
      else if (!shown && opened.value) onHidden()
      else if (!shown) state('instant', false)
    }

    function onShown(atMount = false) {
      opened.value = true
      exiting.value = false
      committed = -1
      openingDetent = host.getAttribute('detent')
      markOpen(container)
      state('open', true)
      flashInstant()
      fallback?.refresh()
      const target = openingIndex()
      const points = positions()
      snapping(false)
      // The dialog's initial focus may have scrolled the panel into view: start from closed.
      if (morphing || atMount || reduced.value) {
        scrollToPosition(points[target] ?? 0)
        snapping(true)
        arrive(target)
        return
      }
      scrollToPosition(points[0] ?? 0)
      void moveTo(target, { cause: 'open' })
    }

    function onHidden() {
      opened.value = false
      exiting.value = false
      stopAnimation()
      drag.cancel()
      cancelRubber()
      pointerDragging = false
      touching = false
      snapping(true)
      for (const name of ['open', 'snapped', 'dragging', 'instant', 'ending']) state(name, false)
      committed = -1
      morphedFrom = null
      setVar('--detent-height', null)
      publishClearance(0)
      for (const invoker of disabledInvokers) invoker.removeAttribute('aria-disabled')
      disabledInvokers.clear()
      const opening = openingDetent
      openingDetent = null
      // explicit: null removes the reflected attribute
      if (host.getAttribute('detent') !== opening) props.detent = opening as string
    }

    container.addEventListener(
      'beforetoggle',
      (event) => {
        const toggle = event as ToggleEvent
        if (toggle.newState === 'open') {
          if (morph(toggle)) return
          flashInstant()
        }
        queueMicrotask(syncOpen)
      },
      { signal },
    )
    container.addEventListener('toggle', syncOpen, { signal })
    // Dialog toggle events are Newly available: the open attribute covers older engines.
    // A remove and re-insert in the same task keeps this component, but the browser rebuilds the
    // scroll box at 0. Put the sheet back on its detent in this microtask, before the scroll event
    // of the reset can be read as a swipe to closed (WebKit may end it with a scrollend), and check
    // again once the next frame is laid out.
    let reinsertFrame = 0
    const resting = () => opened.value && !animating && !pointerDragging && !touching && !exiting.value
    const containerObserver = new MutationObserver((records) => {
      if (records.some((record) => record.type === 'attributes')) syncOpen()
      if (!records.some((record) => [...record.addedNodes].includes(host))) return
      if (resting()) hold()
      cancelAnimationFrame(reinsertFrame)
      reinsertFrame = requestAnimationFrame(() => {
        if (resting()) hold()
      })
    })
    containerObserver.observe(container, { attributes: true, attributeFilter: ['open'], childList: true })
    onScopeDispose(() => {
      containerObserver.disconnect()
      cancelAnimationFrame(reinsertFrame)
    })

    /* -------------------------------------------------------- animated close */

    /**
     * A close intent: Escape, an outside press or a swipe. Dialogs get a cancelable `cancel` first
     * (through requestClose), so apps can keep them open; the exit animation follows from it.
     */
    function requestDismiss(motion?: ReleaseMotion) {
      if (!opened.value || exiting.value) return
      if (dialog && isDialogShown() && dialog.matches(':modal')) {
        pendingMotion = motion
        try {
          if (typeof dialog.requestClose === 'function') dialog.requestClose()
          else if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close()
        } finally {
          pendingMotion = undefined
        }
        if (dialog.open && !exiting.value) returnToRest()
      } else void beginExit({ motion })
    }

    function hideContainer(value?: string) {
      if (dialog && isDialogShown()) dialog.close(value)
      else if (isPopoverShown()) container.hidePopover()
    }

    /** The invoker a morph opened from, while it is still there to morph back into. */
    function morphBackTarget() {
      const source = morphedFrom
      if (!source?.isConnected || reduced.value || typeof document.startViewTransition !== 'function') return null
      const visible = typeof source.checkVisibility === 'function' ? source.checkVisibility() : source.getClientRects().length > 0
      return visible && panel.value ? source : null
    }

    /**
     * The exit: back into the invoker for a sheet that morphed out of it (swipes excepted: they
     * carry their own direction), a crossfade under reduced motion (the skin's `ending` styles,
     * none without a skin), otherwise the slide to closed. Then the container closes.
     */
    async function beginExit({ value, motion }: { value?: string; motion?: ReleaseMotion } = {}) {
      if (exiting.value) return
      exiting.value = true
      state('ending', true)
      const invoker = motion ? null : morphBackTarget()
      if (invoker) {
        stopAnimation()
        const result = transitions.run(() => hideContainer(value), { morph: [panel.value!, invoker], types: ['sheet-view'] })
        await result.updateCallbackDone.catch(() => {})
        exiting.value = false
        return
      }
      let arrived: boolean
      if (reduced.value && !motion) {
        stopAnimation()
        const running = host.getAnimations().filter((animation) => animation.playState !== 'finished')
        arrived = await Promise.all(running.map((animation) => animation.finished)).then(
          () => true,
          () => false,
        )
      } else arrived = await moveTo(0, { cause: 'dismiss', exit: true, motion })
      if (!arrived || !exiting.value) {
        exiting.value = false
        state('ending', false)
        return
      }
      exiting.value = false
      hideContainer(value)
    }

    /**
     * Runs `decide` after the app's listeners of the event being dispatched, so apps decide first:
     * at the container for events that don't bubble, at the window (or the shadow root the event
     * stops at) for those that do, so delegated listeners on ancestors run before it too.
     */
    function afterApp(type: string, decide: (event: Event) => void, at: EventTarget = container) {
      const listener = (event: Event) => {
        at.removeEventListener(type, listener)
        decide(event)
      }
      at.addEventListener(type, listener)
      setTimeout(() => at.removeEventListener(type, listener))
    }

    /** Whether a close gets an exit: a slide or a morph back, or under reduced motion a skin's fade. */
    const animates = () => opened.value && !exiting.value && (reduced.value ? fades() : !atClosed())

    /** Under reduced motion: whether the skin fades the sheet out (`ending` stays on when it does). */
    function fades() {
      state('ending', true)
      const running = host.getAnimations().some((animation) => animation.playState !== 'finished')
      if (!running) state('ending', false)
      return running
    }

    // Escape, back gestures and requestClose() arrive as `cancel`: animate, then close.
    container.addEventListener(
      'cancel',
      (event) => {
        if (event.target !== container || !opened.value) return
        afterApp('cancel', (cancel) => {
          const value = pendingValue
          const motion = pendingMotion
          pendingValue = undefined
          if (cancel.defaultPrevented) return
          if (exiting.value) cancel.preventDefault()
          else if (animates()) {
            cancel.preventDefault()
            void beginExit({ value, motion })
          }
        })
      },
      { capture: true, signal },
    )

    /** Where an image button was pressed, for its `x,y` return value. */
    let imagePress: { button: HTMLInputElement; x: number; y: number } | undefined
    container.addEventListener(
      'click',
      (event) => {
        const button = event.target
        if (!(button instanceof HTMLInputElement) || button.type !== 'image') return
        // Keyboard activation has no coordinate: 0,0, as the browser reports it.
        const { detail, offsetX, offsetY } = event as MouseEvent
        imagePress = detail === 0 ? { button, x: 0, y: 0 } : { button, x: Math.round(offsetX), y: Math.round(offsetY) }
        setTimeout(() => (imagePress = undefined))
      },
      { capture: true, signal },
    )

    /** The value a submitter or close invoker gives the dialog, as the browser computes it. */
    function optionalValue(source: Element | null) {
      if (source instanceof HTMLInputElement && source.type === 'image') {
        const press = imagePress?.button === source ? imagePress : { x: 0, y: 0 }
        return `${press.x},${press.y}`
      }
      if (source instanceof HTMLButtonElement || source instanceof HTMLInputElement) return source.getAttribute('value') ?? undefined
      return undefined
    }

    // close / hide-popover commands: animate, then close with the invoker's value.
    // request-close keeps its native flow (a cancelable `cancel`); only its value is remembered.
    container.addEventListener(
      'command',
      (event) => {
        if (event.target !== container) return
        const command = event.command.toLowerCase()
        const source = event.source ?? null
        recentCommand = { command, source }
        setTimeout(() => (recentCommand = undefined))
        if (!opened.value) return
        if (exiting.value) {
          // Still open while it animates out: showing it again brings it back, closing again waits.
          const reopen = command === 'toggle-popover' || command === 'show-popover'
          if (reopen || command === 'close' || command === 'request-close' || command === 'hide-popover') event.preventDefault()
          if (reopen) {
            interrupt()
            void moveTo(committed > 0 ? committed : openingIndex(), { cause: 'open' })
          }
          return
        }
        if (command === 'request-close') {
          pendingValue = optionalValue(source)
          setTimeout(() => (pendingValue = undefined))
          return
        }
        const closing = command === 'close' || command === 'hide-popover' || (command === 'toggle-popover' && isPopoverShown())
        if (!closing) return
        afterApp('command', (commandEvent) => {
          if (commandEvent.defaultPrevented || !animates()) return
          commandEvent.preventDefault()
          void beginExit({ value: command === 'close' ? optionalValue(source) : undefined })
        })
      },
      { capture: true, signal },
    )

    // <form method="dialog"> closes its dialog: animate first, keep the returnValue.
    container.addEventListener(
      'submit',
      (event) => {
        const form = event.target
        if (!dialog || !(form instanceof HTMLFormElement) || !opened.value || exiting.value) return
        const submitter = (event as SubmitEvent).submitter
        const method = (submitter?.getAttribute('formmethod') ?? form.getAttribute('method') ?? '').toLowerCase()
        if (method !== 'dialog' || form.closest('dialog') !== dialog) return
        const root = form.getRootNode()
        afterApp(
          'submit',
          (submit) => {
            if (submit.defaultPrevented || !animates()) return
            submit.preventDefault()
            void beginExit({ value: optionalValue(submitter ?? null) })
          },
          root instanceof ShadowRoot ? root : window,
        )
      },
      { capture: true, signal },
    )

    // Escape (on keydown, so a repeated close request stays cancelable) and presses outside the
    // panel: the full-viewport container is always hit, so the panel is hit-tested instead. It stays
    // armed while the sheet animates out, so a second Escape waits for the animation too.
    // Native layers the page opened above the sheet (a menu, a picker, a confirm dialog) take their
    // own Escape, and presses inside them are not outside the sheet.
    let pressLayers: Element[] | undefined
    function layersPressedAbove() {
      if (!pressLayers) {
        pressLayers = layersAbove(container, 'press')
        queueMicrotask(() => (pressLayers = undefined))
      }
      return pressLayers
    }
    useDismiss(panel, {
      enabled: () => opened.value,
      escape: () => allowsCloseRequest() && layersAbove(container, 'escape').length === 0,
      outside: allowsLightDismiss,
      ignore: layersPressedAbove,
      closeWatcher: false,
      onDismiss: () => requestDismiss(),
    })

    /* --------------------------------------------------------------- morph */

    /** Opens out of the invoker: cancels the native opening and replays it in a view transition. */
    function morph(event: ToggleEvent) {
      const pending = recentCommand
      const target = panel.value
      if (!props.morph || morphing || !event.cancelable || reduced.value || !pending?.source || !target) return false
      if (typeof document.startViewTransition !== 'function') return false
      let open: (() => void) | undefined
      if (pending.command === 'show-modal' && dialog) open = () => dialog.showModal()
      else if (pending.command === 'toggle-popover' || pending.command === 'show-popover') open = () => container.showPopover()
      if (!open) return false
      event.preventDefault()
      const show = open
      morphing = true
      const result = transitions.run(
        () => {
          show()
          syncOpen()
        },
        { morph: [pending.source, () => panel.value], types: ['sheet-view'] },
      )
      morphedFrom = pending.source
      void result.finished.finally(() => (morphing = false))
      return true
    }

    /* ------------------------------------------------------- user scrolling */

    let settleTimer: ReturnType<typeof setTimeout> | undefined
    const scrollEnd = 'onscrollend' in window

    host.addEventListener(
      'scroll',
      () => {
        if (!opened.value) return
        // Engines dispatch the scroll event of our own jump a frame later (WebKit): not a move.
        if (!animating && !touching && Math.abs(current() - placed) < 0.5) return
        lastScroll = performance.now()
        if (!animating && state('snapped')) state('snapped', false)
        if (touching && !state('dragging')) state('dragging', true)
        if (scrollEnd) return
        clearTimeout(settleTimer)
        settleTimer = setTimeout(settled, 120)
      },
      { passive: true, signal },
    )
    if (scrollEnd) host.addEventListener('scrollend', settled, { signal })
    onScopeDispose(() => clearTimeout(settleTimer))

    // A finger on the sheet: native scrolling moves it. A drag interrupts our own motion; a tap doesn't.
    host.addEventListener('touchstart', () => (touching = true), { passive: true, signal })
    host.addEventListener(
      'touchmove',
      () => {
        if (run) interrupt()
      },
      { passive: true, signal },
    )
    const touchEnd = (event: TouchEvent) => {
      if (event.touches.length) return
      touching = false
      state('dragging', false)
      // Without a scroll after the finger lifts, no scrollend follows: settle here.
      setTimeout(() => {
        if (performance.now() - lastScroll > 100) settled()
      }, 150)
    }
    host.addEventListener('touchend', touchEnd, { passive: true, signal })
    host.addEventListener('touchcancel', touchEnd, { passive: true, signal })
    host.addEventListener(
      'wheel',
      () => {
        if (run && !exiting.value) interrupt()
      },
      { passive: true, signal },
    )
    // The shield is fixed, so a wheel over the dimmed page would scroll the page behind a modal
    // sheet. Touch can't (touch-action: none in the mechanics). Non-modal sheets let events through.
    shield.addEventListener('wheel', (event) => event.preventDefault(), { passive: false, signal })

    // The keyboard covers the bottom of the viewport: the host shrinks above it (mechanics).
    watch(
      [keyboard, opened],
      ([inset, open]) => setVar('--keyboard-inset', open && inset > 0 ? `${inset}px` : null),
      { immediate: true },
    )

    const resize = new ResizeObserver(() => {
      if (opened.value && state('snapped') && !animating && !pointerDragging && !touching && !exiting.value) hold()
    })
    resize.observe(host)
    watch(
      panel,
      (element, previous) => {
        if (previous) resize.unobserve(previous)
        if (element) resize.observe(element)
      },
      { immediate: true },
    )
    onScopeDispose(() => resize.disconnect())

    /* ------------------------------------------------------------ mouse drag */

    /** Scroll position when the mouse went down: the drag writes relative to it. */
    let pressFrom = 0
    let dragFrom = 0
    let dragPoints: number[] = []
    let dragOpenEnd = 0
    let dragDimension = 1

    function onScrollbar(target: Element, event: PointerEvent) {
      const scrolls = target.scrollHeight > target.clientHeight || target.scrollWidth > target.clientWidth
      if (!scrolls) return false
      const box = target.getBoundingClientRect()
      const x = event.clientX - box.left - target.clientLeft
      const y = event.clientY - box.top - target.clientTop
      return x < 0 || y < 0 || x > target.clientWidth || y > target.clientHeight
    }

    function canDrag(event: PointerEvent) {
      const target = event.target
      if (event.pointerType !== 'mouse' || !opened.value || !(target instanceof Element)) return false
      // Presses inside a nested sheet drag that sheet, not this one.
      if (target.closest(host.localName) !== host || target.closest(NO_DRAG) || onScrollbar(target, event)) return false
      pressFrom = current()
      return true
    }

    function dragStart() {
      interrupt()
      pointerDragging = true
      cause = 'gesture'
      snapping(false)
      state('dragging', true)
      state('snapped', false)
      dragFrom = pressFrom
      dragPoints = positions()
      dragOpenEnd = dragPoints[ordered(dragPoints).at(-1) ?? 1] ?? 0
      dragDimension = inline.value ? host.clientWidth : host.clientHeight
    }

    /**
     * Past the largest detent the panel follows with rising resistance instead of stopping: the
     * scroll position stays on that detent (content may go on below it) and only the rubber band moves.
     */
    function dragMove(info: DragInfo) {
      const raw = dragFrom - (inline.value ? info.dx : info.dy)
      const direction = Math.sign(dragOpenEnd - (dragPoints[0] ?? 0)) || 1
      const over = (raw - dragOpenEnd) * direction
      if (over > 0 && Math.abs(current() - dragOpenEnd) >= 0.5) scrollToPosition(dragOpenEnd)
      setRubber(over > 0 ? rubberband(over, dragDimension) : 0)
    }

    /**
     * Release: faster than 0.11 px/ms commits in that direction (or closes), to the detent nearest
     * where momentum would carry the sheet, at least the next one; slower settles on the nearest.
     * A spring carries the release velocity, with bounce only after a flick (never under reduced motion).
     */
    function dragEnd(info: DragEndInfo) {
      pointerDragging = false
      state('dragging', false)
      releaseRubber()
      if (!opened.value) return
      const points = positions()
      const here = current()
      const velocity = -(inline.value ? info.velocity.x : info.velocity.y)
      const projection = -(inline.value ? info.projection.x : info.projection.y)
      const flick = !info.canceled && Math.abs(velocity) > COMMIT_VELOCITY
      const candidates = props.dismissible ? [0, ...detentIndices()] : detentIndices()
      const ahead = flick ? candidates.filter((index) => ((points[index] ?? 0) - here) * Math.sign(velocity) > 1) : []
      const target = ahead.length ? nearestOf(points, ahead, here + projection) : nearestOf(points, candidates, here)
      const spring = flick && !reduced.value ? SPRING_RELEASE : SPRING_DEFAULT
      const motion: ReleaseMotion = { spring, velocity: info.canceled ? 0 : velocity }
      if (target === 0) requestDismiss(motion)
      else void moveTo(target, { cause: 'gesture', motion })
    }

    let rubber: Animation | undefined
    let rubberRun: Run | undefined
    let bounce: Animation | undefined

    /** The rubber band is a paused, additive Web Animation on the panel: never its style. */
    function setRubber(offset: number) {
      rubberRun?.stop()
      rubberRun = undefined
      if (!offset && !rubber) return
      rubber ??= createOffset()
      if (rubber) rubber.currentTime = offset
    }

    /** A release spring's overshoot past the open end of the scroll range, the same way. */
    function setBounce(offset: number) {
      if (!offset && !bounce) return
      bounce ??= createOffset()
      if (bounce) bounce.currentTime = offset
    }

    function cancelBounce() {
      bounce?.cancel()
      bounce = undefined
    }
    onScopeDispose(cancelBounce)

    /** A paused, additive translate of the panel toward the open side: 1ms of time is 1px. */
    function createOffset() {
      const element = panel.value
      if (!element) return undefined
      const rtl = getComputedStyle(host).direction === 'rtl'
      // The direction the sheet opens toward, on screen.
      const vectors: Record<SheetSide, readonly [x: number, y: number]> = {
        bottom: [0, -1],
        top: [0, 1],
        end: [rtl ? 1 : -1, 0],
        start: [rtl ? -1 : 1, 0],
      }
      const [x, y] = vectors[side.value]
      const animation = element.animate(
        { translate: ['0px 0px', `${x * 1000}px ${y * 1000}px`] },
        { duration: 1000, easing: 'linear', fill: 'both', composite: 'add' },
      )
      animation.pause()
      animation.currentTime = 0
      return animation
    }

    function releaseRubber() {
      const animation = rubber
      if (!animation) return
      const from = Number(animation.currentTime ?? 0)
      if (from < 0.5) {
        cancelRubber()
        return
      }
      const active = animateValue(from, 0, SPRING_DEFAULT, (value) => (animation.currentTime = value))
      rubberRun = active
      void active.done.then((arrived) => {
        if (arrived && rubberRun === active) cancelRubber()
      })
    }

    function cancelRubber() {
      rubberRun?.stop()
      rubberRun = undefined
      rubber?.cancel()
      rubber = undefined
    }
    onScopeDispose(cancelRubber)

    /* ------------------------------------------------ steps, handle, commands */

    function stepTarget(direction: 1 | -1, wrap: boolean, points = positions()) {
      const order = ordered(points)
      const here = sizeOf(points, restingIndex(points))
      let next = direction > 0 ? order.find((index) => sizeOf(points, index) > here + 1) : order.findLast((index) => sizeOf(points, index) < here - 1)
      if (next === undefined && wrap) next = direction > 0 ? order[0] : order.at(-1)
      return next === undefined || Math.abs(sizeOf(points, next) - here) < 1 ? undefined : next
    }

    function step(direction: 1 | -1, why: Cause, { wrap = false, instant = false, announce = false } = {}) {
      if (!opened.value || exiting.value) return
      const points = positions()
      const next = stepTarget(direction, wrap, points)
      if (next === undefined) return
      if (announce) announceSize(points, next)
      void moveTo(next, { cause: why, instant })
    }

    function toExtreme(direction: 1 | -1, why: Cause, instant: boolean) {
      if (!opened.value || exiting.value) return
      const points = positions()
      const order = ordered(points)
      const next = direction > 0 ? order.at(-1) : order[0]
      if (next === undefined || Math.abs(sizeOf(points, next) - sizeOf(points, restingIndex(points))) < 1) return
      announceSize(points, next)
      void moveTo(next, { cause: why, instant })
    }

    /** The handle's value text, spoken through the live region: how much of the viewport the sheet takes. */
    function announceSize(points: readonly number[], index: number) {
      const dimension = inline.value ? host.clientWidth : host.clientHeight
      if (!dimension) return
      const lang = host.closest('[lang]')?.getAttribute('lang') || undefined
      let format: Intl.NumberFormat
      try {
        format = new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 0 })
      } catch {
        format = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 0 })
      }
      live.announce(format.format(Math.min(sizeOf(points, index) / dimension, 1)))
    }

    function handles() {
      const element = panel.value
      if (!element) return []
      return [...element.querySelectorAll<HTMLElement>('[data-part="handle"]')].filter((handle) => handle.closest(host.localName) === host)
    }

    function invokers() {
      if (!host.id) return []
      const root = host.getRootNode() as Document | ShadowRoot
      return [...root.querySelectorAll<HTMLElement>(`[commandfor="${CSS.escape(host.id)}"]`)]
    }

    /** Invokers this component disabled: only these get `aria-disabled` removed again. */
    const disabledInvokers = new Set<HTMLElement>()

    /** ARIA on the parts we know: the handle's name and expanded state, and the invokers' disabled state. */
    function syncControls() {
      const points = positions()
      const sizes = ordered(points).map((index) => Math.round(sizeOf(points, index)))
      const here = Math.round(sizeOf(points, restingIndex(points)))
      const largest = Math.max(...sizes)
      const smallest = Math.min(...sizes)
      const resizable = new Set(sizes).size > 1
      for (const handle of handles()) {
        if (!handle.hasAttribute('aria-label') && !handle.hasAttribute('aria-labelledby') && !handle.textContent?.trim()) {
          const name = t('resizeSheet')
          handle.setAttribute('aria-label', name)
          warn(`filled in aria-label="${name}" on the handle: name it yourself to say what the sheet holds`)
        }
        if (resizable) handle.setAttribute('aria-expanded', String(here >= largest))
        else handle.removeAttribute('aria-expanded')
      }
      for (const invoker of invokers()) {
        const command = invoker.getAttribute('command')?.toLowerCase()
        const inert = command === '--expand' ? here >= largest : command === '--collapse' ? here <= smallest : undefined
        if (inert === undefined) continue
        if (inert) {
          if (invoker.getAttribute('aria-disabled') === 'true') continue
          invoker.setAttribute('aria-disabled', 'true')
          disabledInvokers.add(invoker)
        } else if (disabledInvokers.delete(invoker)) invoker.removeAttribute('aria-disabled')
      }
    }

    function handleOf(event: Event) {
      const target = event.target
      if (!(target instanceof Element)) return null
      const handle = target.closest<HTMLElement>('[data-part="handle"]')
      return handle && handle.closest(host.localName) === host ? handle : null
    }

    /** Arrow keys that grow and shrink the sheet: toward the open side grows it. */
    function keyDirection(key: string): 1 | -1 | 0 {
      const rtl = getComputedStyle(host).direction === 'rtl'
      const grow: Record<SheetSide, string> = {
        bottom: 'ArrowUp',
        top: 'ArrowDown',
        end: rtl ? 'ArrowRight' : 'ArrowLeft',
        start: rtl ? 'ArrowLeft' : 'ArrowRight',
      }
      const shrink: Record<SheetSide, string> = {
        bottom: 'ArrowDown',
        top: 'ArrowUp',
        end: rtl ? 'ArrowLeft' : 'ArrowRight',
        start: rtl ? 'ArrowRight' : 'ArrowLeft',
      }
      return key === grow[side.value] ? 1 : key === shrink[side.value] ? -1 : 0
    }

    watch(
      panel,
      (element, _, onCleanup) => {
        if (!element) return
        const controller = new AbortController()
        // Click (pointer, Enter, Space) cycles through the detents; keyboard-initiated moves jump.
        element.addEventListener(
          'click',
          (event) => {
            if (!handleOf(event) || event.defaultPrevented) return
            step(1, 'handle', { wrap: true, instant: event.detail === 0, announce: true })
          },
          { signal: controller.signal },
        )
        element.addEventListener(
          'keydown',
          (event) => {
            if (!handleOf(event) || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
            const direction = keyDirection(event.key)
            if (direction) step(direction, 'handle', { instant: true, announce: true })
            else if (event.key === 'Home' || event.key === 'End') toExtreme(event.key === 'End' ? 1 : -1, 'handle', true)
            else return
            event.preventDefault()
          },
          { signal: controller.signal },
        )
        if (opened.value) syncControls()
        onCleanup(() => controller.abort())
      },
      { immediate: true },
    )

    // Invokers pressed with Enter or Space jump, as keyboard-initiated moves do (a trusted click
    // with no pointer detail is a keyboard activation; the command follows it in the same task).
    // At the window, in the capture phase: ahead of an invoker polyfill's document listener.
    let keyboardSource: Element | null = null
    window.addEventListener(
      'click',
      (event) => {
        const target = event.composedPath()[0]
        if (!event.isTrusted || event.detail !== 0 || !(target instanceof Element)) return
        keyboardSource = target.closest('[commandfor]')
        setTimeout(() => (keyboardSource = null))
      },
      { capture: true, signal },
    )
    const byKeyboard = (event: Event & { source?: Element | null }) => !!event.source && event.source === keyboardSource

    onCommand('--expand', (event) => step(1, 'command', { instant: byKeyboard(event) }))
    onCommand('--collapse', (event) => step(-1, 'command', { instant: byKeyboard(event) }))
    onCommand('--detent', (event) => {
      const value = event.source instanceof HTMLElement ? event.source.dataset.detent : undefined
      if (value === undefined) return
      if (!opened.value) {
        // Closed: the next opening rests there.
        if (detentIndex(value) > 0) props.detent = value
        return
      }
      const index = detentIndex(value)
      if (index > 0 && !exiting.value) void moveTo(index, { cause: 'command', instant: byKeyboard(event) })
    })

    // Setting `detent` while open moves there (no detentchange: the app knows what it set).
    watch(
      () => props.detent,
      (value) => {
        if (!opened.value || exiting.value) return
        const index = detentIndex(value)
        if (index > 0 && index !== committed) void moveTo(index, { cause: 'property' })
      },
    )

    /* -------------------------------------------------------------- nesting */

    /** The open sheet above this one (the first nested one), which drives the covered indent. */
    const covering = shallowRef<HTMLElement | null>(null)

    watch(
      panel,
      (element, _, onCleanup) => {
        if (!element) return
        const recount = () => {
          const open = [...element.querySelectorAll<HTMLElement>(host.localName)].filter((sheet) => {
            const holder = sheet.parentElement
            if (!holder) return false
            if (holder instanceof HTMLDialogElement && holder.open) return true
            try {
              return holder.matches(':popover-open')
            } catch {
              return false
            }
          })
          state('covered', open.length > 0)
          // Always written on this host, so a nested sheet doesn't inherit its parent's count.
          setVar('--nested-count', String(open.length))
          covering.value = open[0] ?? null
          fallback?.refresh()
        }
        const controller = new AbortController()
        // After a nested container's beforetoggle, before its first frame: covered in sync with it.
        element.addEventListener('beforetoggle', () => queueMicrotask(recount), { capture: true, signal: controller.signal })
        element.addEventListener('toggle', recount, { capture: true, signal: controller.signal })
        const mutations = new MutationObserver(recount)
        mutations.observe(element, { subtree: true, attributes: true, attributeFilter: ['open'] })
        recount()
        onCleanup(() => {
          controller.abort()
          mutations.disconnect()
        })
      },
      { immediate: true },
    )

    /* ------------------------------------------ scroll-driven effects fallback */

    // Where scroll timelines are missing (Firefox before 159), the container's --sheet-progress and
    // the skin's --sheet keyframes follow the scroll position from script instead. The module (and
    // Motion's scroll()) loads only there.
    if (typeof CSS !== 'undefined' && !CSS.supports('animation-timeline: scroll()')) {
      const scope = effectScope()
      let alive = true
      onScopeDispose(() => {
        alive = false
        scope.stop()
      })
      void import('./scroll-fallback').then(({ useSheetScrub }) => {
        if (!alive) return
        fallback = scope.run(() => useSheetScrub({ host, progress, inline, panel, covering }))
        if (opened.value) fallback?.refresh()
      })
    }

    /* ------------------------------------------------------------------ mount */

    // Opened before this component mounted (a lazy load, a move, open at load): no enter motion.
    if (isShown()) onShown(true)
  }
}

/** Effect time of the paused --sheet-progress animation where there is no ScrollTimeline. */
const PROGRESS_SPAN = 1000

/**
 * `--sheet-progress`, the travel the container hands its ::backdrop (see the document mechanics),
 * must be a registered number to animate smoothly. Registered from script, as scroll-scene does:
 * the document mechanics are also adopted into shadow roots, where `@property` is ignored.
 */
function registerProgress() {
  try {
    CSS.registerProperty({ name: '--sheet-progress', syntax: '<number>', inherits: false, initialValue: '0' })
  } catch {
    // Already registered, by another sheet or by the author's own @property (or no CSS object).
  }
}
