import { pointer } from './schema'
import {
  computed,
  onScopeDispose,
  shallowRef,
  useAnchor,
  useDismiss,
  useElement,
  usePresence,
  watch,
  watchEffect,
} from '@ui/core'
import { describe, firstInvoker, openedOnConnect, reconnected, triggersOf, type HintPopover } from './schema'

/*
  Shared by every hint in the document: the controllers of mounted hints, the delay group, one set
  of delegated listeners, and one stylesheet per tree for the interest delays of the triggers and
  for named anchors. Nothing here runs until the first hint mounts.
*/
type CloseReason = 'pointer' | 'focus' | 'escape' | 'press' | 'scroll' | 'replaced' | 'outside'
/** What opened the hint: it decides what closes it again. */
type OpenedBy = 'hover' | 'focus' | 'touch' | 'other'

interface Opening {
  readonly source: Element | null
  readonly instant: boolean
  readonly by: OpenedBy
}

/** What the delegated listeners call on a mounted hint. */
interface Controller {
  readonly host: HTMLElement
  isOpen(): boolean
  /** Open because of hover or keyboard focus: only these start the delay group. */
  interestOpen(): boolean
  enter(source: Element): void
  leave(source: Element, event: PointerEvent): void
  enterHint(): void
  leaveHint(event: PointerEvent): void
  focus(source: Element): void
  blur(source: Element, event: FocusEvent): void
  press(source: Element, event: PointerEvent): void
  touchEnd(source: Element, duration: number): void
  activate(source: Element): void
  rewire(source: Element): void
  pressOutside(path: EventTarget[]): void
  scrolled(target: EventTarget | null): void
  close(reason: CloseReason): void
}

type InterestInvoker = Element & { interestForElement?: Element | null }
type InterestLike = Event & { readonly source?: Element | null }

/** A hint that opens this soon after another one closed skips its delay and its motion. */
const GROUP_WINDOW = 300
/** A native interest this close to the element's own timer may open the hint itself. */
const TIMER_SLACK = 60
/** Hover that starts this soon after a scroll may be content moving under a still pointer. */
const SCROLL_SETTLE = 300
/** Touch presses shorter than this are taps, and a tap never shows a hint. */
const LONG_PRESS = 450
const SIDES = ['top', 'right', 'bottom', 'left'] as const
/** Out of reach for the polyfill's hover and focus timers (its long-press has no delay). */
const POLYFILL_DELAY = '3600s'
const INVOKER_ATTRIBUTES = ['interestfor', 'commandfor', 'popovertarget']

const controllers = new Map<Element, Controller>()
const touches = new Map<number, { source: Element; controller: Controller; at: number }>()
const sheets = new WeakMap<Node, { sheet: CSSStyleSheet; rules: Map<string, string>; text: string }>()
let lastClosed = -Infinity
let lastEscape = -Infinity
// explicit: a trigger that slid under a still pointer during a scroll; hover starts once the pointer moves
let unmoved: { source: Element; controller: Controller; x: number; y: number; watch: AbortController } | null = null
// explicit: set while a hint is being shown, so hints it replaces close without motion
let openingHint: Element | null = null
// explicit: document listeners exist only while a hint is mounted
let listeners: AbortController | undefined
let instances = 0

// Rarely needed paths live in their own chunks: the shortcut part (shortcut.ts), loaded with the
// first trigger that has aria-keyshortcuts, and placement without anchor positioning
// (anchor-fallback.ts), loaded only in engines that lack it.
// explicit: set once shortcut.ts has loaded
let shortcuts: typeof import('./shortcut') | undefined
// explicit: started by the first shortcut to show
let loadingShortcuts: Promise<unknown> | undefined
const loadShortcuts = () => (loadingShortcuts ??= import('./shortcut').then((module) => (shortcuts = module)))
// explicit: started where anchor positioning is missing
let loadingFallback: Promise<typeof import('./anchor-fallback')> | undefined


/**
 * Another hint is open from hover or focus, or one closed moments ago: the next one opens without
 * delay or motion. Hints opened by script, a command, `open` or a long-press don't count: the group
 * starts only once the user has shown interest.
 */
function warm(except: Element) {
  for (const controller of controllers.values()) {
    if (controller.host !== except && controller.interestOpen()) return true
  }
  return performance.now() - lastClosed < GROUP_WINDOW
}

/** `node` is `ancestor` or inside it, across shadow roots. */
function contains(ancestor: Node, node: Node | null) {
  for (let current = node; current; current = current.parentNode ?? (current instanceof ShadowRoot ? current.host : null)) {
    if (current === ancestor) return true
  }
  return false
}

/** The element an interest invoker points at: the reflected property, or its IDREF in the invoker's tree. */
function interestTarget(source: Element) {
  const reflected = (source as InterestInvoker).interestForElement
  if (reflected !== undefined) return reflected
  const id = source.getAttribute('interestfor')
  const root = source.getRootNode()
  return id && (root instanceof Document || root instanceof ShadowRoot) ? root.getElementById(id) : null
}

/** The trigger an event happened on, with the mounted hint it points at. */
function sourceOf(event: Event) {
  for (const node of event.composedPath()) {
    if (!(node instanceof Element)) continue
    // Inside a hint: hints hold text, never triggers.
    if (controllers.has(node)) return undefined
    if (!node.hasAttribute('interestfor')) continue
    const target = interestTarget(node)
    const controller = target ? controllers.get(target) : undefined
    return controller ? { source: node, controller } : undefined
  }
  return undefined
}

function hintOf(event: Event) {
  for (const node of event.composedPath()) {
    const controller = node instanceof Element ? controllers.get(node) : undefined
    if (controller) return controller
  }
  return undefined
}

/** Mice and pens hover; touch has no hover, so its over/out pairs are ignored. */
const hovers = (event: PointerEvent) => event.pointerType !== 'touch'

function onPointerover(event: PointerEvent) {
  if (!hovers(event)) return
  hintOf(event)?.enterHint()
  const found = sourceOf(event)
  if (!found) return
  // Engines send pointerover when scrolled content moves a trigger under a pointer that stays
  // still. That isn't interest: the hover starts only once the pointer itself moves.
  if (scrolledRecently()) return awaitMove(found.source, found.controller, event)
  if (unmoved?.source !== found.source) stopAwaiting()
  found.controller.enter(found.source)
  found.controller.rewire(found.source)
}

function onPointerout(event: PointerEvent) {
  if (!hovers(event)) return
  hintOf(event)?.leaveHint(event)
  const found = sourceOf(event)
  if (unmoved && found?.source === unmoved.source && !(event.relatedTarget instanceof Node && contains(unmoved.source, event.relatedTarget))) {
    stopAwaiting()
  }
  found?.controller.leave(found.source, event)
}

const scrolledRecently = () => performance.now() - pointer.scrolledAt < SCROLL_SETTLE

function awaitMove(source: Element, controller: Controller, at: { clientX: number; clientY: number }) {
  stopAwaiting()
  const watch = new AbortController()
  unmoved = { source, controller, x: at.clientX, y: at.clientY, watch }
  document.addEventListener(
    'pointermove',
    (move) => {
      const waiting = unmoved
      // Engines also send moves at the same spot after a scroll: only a real move counts.
      if (!waiting || !hovers(move) || (move.clientX === waiting.x && move.clientY === waiting.y)) return
      stopAwaiting()
      if (sourceOf(move)?.source !== waiting.source) return
      waiting.controller.enter(waiting.source)
      waiting.controller.rewire(waiting.source)
    },
    { capture: true, passive: true, signal: watch.signal },
  )
}

function stopAwaiting() {
  unmoved?.watch.abort()
  unmoved = null
}

function onPointerdown(event: PointerEvent) {
  const path = event.composedPath()
  for (const controller of controllers.values()) controller.pressOutside(path)
  const found = sourceOf(event)
  if (!found) return
  if (event.pointerType === 'touch') touches.set(event.pointerId, { ...found, at: performance.now() })
  found.controller.press(found.source, event)
}

function onPointerup(event: PointerEvent) {
  const touch = touches.get(event.pointerId)
  if (!touch) return
  touches.delete(event.pointerId)
  touch.controller.touchEnd(touch.source, event.type === 'pointerup' ? performance.now() - touch.at : Infinity)
}

function onFocusin(event: FocusEvent) {
  const found = sourceOf(event)
  found?.controller.focus(found.source)
  found?.controller.rewire(found.source)
}

function onFocusout(event: FocusEvent) {
  const found = sourceOf(event)
  found?.controller.blur(found.source, event)
}

function onClick(event: MouseEvent) {
  // Keyboard activation (Enter, Space) and click() come without a pointer press first.
  if (event.detail !== 0) return
  const found = sourceOf(event)
  found?.controller.activate(found.source)
}

function onKeydown(event: KeyboardEvent) {
  // Popovers the platform or the interestfor polyfill close on Escape still close without motion.
  if (event.key === 'Escape') lastEscape = performance.now()
}

function onScroll(event: Event) {
  for (const controller of controllers.values()) controller.scrolled(event.target)
}

function listen() {
  if (listeners) return
  listeners = new AbortController()
  const options = { capture: true, passive: true, signal: listeners.signal }
  document.addEventListener('pointerover', onPointerover, options)
  document.addEventListener('pointerout', onPointerout, options)
  document.addEventListener('pointerdown', onPointerdown, options)
  document.addEventListener('pointerup', onPointerup, options)
  document.addEventListener('pointercancel', onPointerup, options)
  document.addEventListener('focusin', onFocusin, options)
  document.addEventListener('focusout', onFocusout, options)
  document.addEventListener('click', onClick, options)
  document.addEventListener('keydown', onKeydown, options)
  window.addEventListener('scroll', onScroll, options)
}

function unlisten() {
  if (controllers.size || !listeners) return
  listeners.abort()
  listeners = undefined
  touches.clear()
  stopAwaiting()
}

/**
 * Adds, replaces or (with `null`) removes one rule of the tree's stylesheet, in @layer ui.mechanics.
 * The sheet is rebuilt, never edited in place: WebKit ignores value changes inside adopted sheets.
 */
function writeRule(root: Node, key: string, css: string | null) {
  let entry = sheets.get(root)
  if (!entry) {
    if (css === null || !(root instanceof Document || root instanceof ShadowRoot)) return
    entry = { sheet: new CSSStyleSheet(), rules: new Map(), text: '' }
    sheets.set(root, entry)
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, entry.sheet]
  }
  if (css === null) entry.rules.delete(key)
  else entry.rules.set(key, css)
  const text = entry.rules.size ? `@layer ui.mechanics {\n${[...entry.rules.values()].join('\n')}\n}` : ''
  if (text === entry.text) return
  entry.text = text
  entry.sheet.replaceSync(text)
}

/** Whether `node` is a button or link that points at `hint`. */
function pointsAt(node: EventTarget, hint: Element) {
  return !!hint.id && node instanceof Element && INVOKER_ATTRIBUTES.some((name) => node.getAttribute(name) === hint.id)
}

/** Whether a command or popovertarget invoker toggles or hides its popover, rather than only showing it. */
function toggles(invoker: Element) {
  if (invoker.hasAttribute('commandfor')) return invoker.getAttribute('command')?.toLowerCase() !== 'show-popover'
  if (invoker.hasAttribute('popovertarget')) return invoker.getAttribute('popovertargetaction')?.toLowerCase() !== 'show'
  return false
}

/** The behavior: runs once per mount, in an effect scope the element owns (docs/plan.md §3.4). */
export default function behavior() {
  // Behavior only: the class in schema.ts owns the host, its attributes and the popover attribute.
  // This component mounts on the first interest in a trigger. Hover, keyboard focus and presses on
  // triggers are tracked here for every engine; native interest invokers (or the interestfor
  // polyfill) add touch long-press and, natively, the tooltip semantics. Their events are accepted
  // or canceled so the delays, the delay group and the dismiss rules are the same everywhere.

  const { host, props, state, hostStyle, on, warn } = useElement<typeof HintPopover>()

  const root = host.getRootNode()
  const uid = ++instances
  /** Mirrors `:popover-open`, from the `toggle` events. */
  const shown = shallowRef(false)
  /** The anchor is live from the moment the hint starts opening until its exit ends. */
  const anchoring = shallowRef(false)
  // explicit: no trigger until the hint opens
  const anchor = shallowRef<Element | null>(null)
  // explicit: unknown until the hint opens
  const implicit = shallowRef<boolean | undefined>(undefined)

  // explicit: the triggers under the pointer and with keyboard focus, when any
  let hovered: Element | null = null
  let focused: Element | null = null
  // explicit: a trigger that was pressed or escaped stays quiet until the pointer or focus leaves it
  let suppressed: Element | null = null
  // explicit: a touch press in progress on a trigger
  let pressing: Element | null = null
  // explicit: the last short touch on a trigger
  let lastTap: { source: Element; at: number } | null = null
  let overHint = false
  let openedBy: OpenedBy = 'other'
  let openTimer = 0
  let openAt = 0
  let closeTimer = 0
  // explicit: set while the pointer crosses the gap between the trigger and the hint
  let bridge: AbortController | undefined
  // explicit: the reason for the opening or closing this element starts itself
  let opening: Opening | null = null
  let nativeOpening: Opening | null = null
  let closing: CloseReason | null = null
  // explicit: watches the trigger while the hint is open, to notice it leaving the document
  let anchorWatch: ResizeObserver | undefined
  // explicit: the last press on a button that points at the hint, and one that light-dismissed it
  let pressedInvoker: { node: Element; at: number } | null = null
  let relightBy: { node: Element; at: number } | null = null

  const isOpen = () => host.matches(':popover-open')
  const disabled = (source: Element) => source.matches(':disabled')
  const interestDriven = () => openedBy === 'hover' || openedBy === 'focus'
  const interested = () => hovered !== null || overHint || focused !== null || bridge !== undefined
  const offset = computed(() => {
    const value = props.offset.trim()
    return /^-?(\d+\.?\d*|\.\d+)$/.test(value) ? `${value}px` : value
  })


  /* ---------------------------------------------------------------- opening and closing */

  function open(source: Element | null, how: Omit<Opening, 'source'>) {
    window.clearTimeout(openTimer)
    openTimer = 0
    if (isOpen() || !host.isConnected || !host.hasAttribute('popover')) return
    opening = { source, ...how }
    const previous = anchor.value
    try {
      // Shown with its trigger as the source: the trigger is the implicit anchor.
      host.showPopover(source instanceof HTMLElement ? { source } : undefined)
      if (supported && previous && source !== previous) refreshImplicitAnchor()
    } catch {
      // Not a popover (the author removed the attribute) or detached on the way.
    } finally {
      opening = null
    }
  }

  function close(reason: CloseReason) {
    window.clearTimeout(openTimer)
    window.clearTimeout(closeTimer)
    openTimer = 0
    releaseBridge()
    if (reason === 'escape' || reason === 'press') suppressed = anchor.value
    if (!isOpen()) return
    closing = reason
    try {
      host.hidePopover()
    } catch {
      // Already hiding.
    } finally {
      closing = null
    }
  }

  /** Moves an open hint to another of its triggers, without motion. */
  function switchTo(source: Element, by: OpenedBy) {
    close('replaced')
    open(source, { instant: true, by })
  }

  /**
   * Firefox keeps the old implicit anchor of a popover hidden and shown again with another source in
   * the same task (a switch, or a focusout and focusin pair): a change of position-anchor makes it
   * resolve the new source.
   */
  function refreshImplicitAnchor() {
    if (!isOpen() || getComputedStyle(host).positionAnchor !== 'auto') return
    hostStyle('position-anchor', 'none')
    void host.offsetWidth
    hostStyle('position-anchor', 'auto')
  }

  /** Closes once the pointer has been away from the trigger, the gap and the hint for `close-delay`. */
  function scheduleClose(x?: number, y?: number) {
    if (interested()) return
    if (x !== undefined && y !== undefined && inGap(x, y)) return holdBridge()
    window.clearTimeout(closeTimer)
    closeTimer = window.setTimeout(() => {
      if (!interested()) close('pointer')
    }, Math.max(0, props.closeDelay))
  }

  /**
   * The gap between the trigger and the hint (the offset), across the width of both. WCAG 1.4.13:
   * the pointer can travel from the trigger into the hint however slowly it moves.
   */
  function inGap(x: number, y: number) {
    const trigger = anchor.value
    if (!trigger?.isConnected) return false
    const a = trigger.getBoundingClientRect()
    const h = host.getBoundingClientRect()
    const slack = 1
    const across = (start: number, end: number, value: number) => value >= start - slack && value <= end + slack
    if (h.bottom <= a.top + slack) return across(h.bottom, a.top, y) && across(Math.min(a.left, h.left), Math.max(a.right, h.right), x)
    if (h.top >= a.bottom - slack) return across(a.bottom, h.top, y) && across(Math.min(a.left, h.left), Math.max(a.right, h.right), x)
    if (h.right <= a.left + slack) return across(h.right, a.left, x) && across(Math.min(a.top, h.top), Math.max(a.bottom, h.bottom), y)
    if (h.left >= a.right - slack) return across(a.right, h.left, x) && across(Math.min(a.top, h.top), Math.max(a.bottom, h.bottom), y)
    return false
  }

  function holdBridge() {
    if (bridge) return
    bridge = new AbortController()
    document.addEventListener(
      'pointermove',
      (event) => {
        if (hovered || overHint) return releaseBridge()
        if (inGap(event.clientX, event.clientY)) return
        releaseBridge()
        scheduleClose()
      },
      { passive: true, signal: bridge.signal },
    )
  }

  function releaseBridge() {
    bridge?.abort()
    bridge = undefined
  }

  /* ---------------------------------------------------------------- triggers */

  const controller: Controller = {
    host,
    isOpen,
    interestOpen: () => isOpen() && interestDriven(),
    close,

    enter(source) {
      if (hovered === source) return
      hovered = source
      window.clearTimeout(closeTimer)
      releaseBridge()
      if (suppressed === source || disabled(source)) return
      if (isOpen()) {
        if (anchor.value !== source && openedBy !== 'other') switchTo(source, 'hover')
        return
      }
      if (warm(host)) return open(source, { instant: true, by: 'hover' })
      window.clearTimeout(openTimer)
      const delay = Math.max(0, props.delay)
      openAt = performance.now() + delay
      openTimer = window.setTimeout(() => {
        openTimer = 0
        if (hovered === source) open(source, { instant: warm(host), by: 'hover' })
      }, delay)
    },

    leave(source, event) {
      // Moving between the trigger's own children is no leave. (Firefox updates :hover only after
      // pointerout, so the related target decides.)
      if (event.relatedTarget instanceof Node && contains(source, event.relatedTarget)) return
      if (hovered === source) hovered = null
      if (suppressed === source) suppressed = null
      window.clearTimeout(openTimer)
      openTimer = 0
      if (isOpen() && interestDriven()) scheduleClose(event.clientX, event.clientY)
    },

    enterHint() {
      overHint = true
      window.clearTimeout(closeTimer)
      releaseBridge()
    },

    leaveHint(event) {
      if (event.relatedTarget instanceof Node && contains(host, event.relatedTarget)) return
      overHint = false
      if (isOpen() && interestDriven()) scheduleClose(event.clientX, event.clientY)
    },

    focus(source) {
      // Pointer focus (a click) shows nothing more than hovering did; keyboard focus shows the hint.
      if (suppressed === source || disabled(source) || !source.matches(':focus-visible')) return
      focused = source
      window.clearTimeout(closeTimer)
      if (isOpen()) {
        if (anchor.value !== source && openedBy !== 'other') switchTo(source, 'focus')
        return
      }
      // Keyboard-initiated: no delay and no motion.
      open(source, { instant: true, by: 'focus' })
    },

    blur(source, event) {
      if (suppressed === source) suppressed = null
      if (focused !== source) return
      focused = null
      if (event.relatedTarget instanceof Node && contains(host, event.relatedTarget)) return
      if (!isOpen() || !interestDriven() || hovered || overHint) return
      close('focus')
    },

    press(source, event) {
      window.clearTimeout(openTimer)
      openTimer = 0
      if (event.pointerType === 'touch') {
        // A press may turn into a long-press, which shows the hint; a tap never does.
        pressing = source
        if (isOpen()) close('outside')
        return
      }
      // Pressed: the hint steps aside (for the menu or dialog the button opens) until the pointer leaves.
      suppressed = source
      if (isOpen()) close('press')
    },

    touchEnd(source, duration) {
      if (pressing === source) pressing = null
      if (duration < LONG_PRESS) lastTap = { source, at: performance.now() }
    },

    rewire(source) {
      // The interestfor polyfill sets aria-describedby on its first interaction with a trigger, after
      // this listener: add the author's descriptions back once it has.
      window.setTimeout(() => describe(source, host))
      // Hover and focus come before the opening: fetch the shortcut part while the delay runs.
      if (!shortcuts && source.hasAttribute('aria-keyshortcuts')) loadShortcuts().catch(() => {})
    },

    activate(source) {
      suppressed = source
      window.clearTimeout(openTimer)
      openTimer = 0
      if (isOpen()) close('press')
    },

    pressOutside(path) {
      const invoker = path.find((node): node is Element => pointsAt(node, host))
      if (invoker) pressedInvoker = { node: invoker, at: performance.now() }
      // Hints opened by long-press, a command or a script close on the next press elsewhere, as
      // popover="hint" does natively; hover and focus hints close when interest moves away.
      if (!isOpen() || interestDriven() || path.includes(host)) return
      if (invoker || path.some((node) => node === anchor.value)) return
      close('outside')
    },

    scrolled(target) {
      // A hint opened by keyboard focus stays while focus scrolls its trigger into view.
      if (!isOpen() || !(target instanceof Node) || (openedBy === 'focus' && supported)) return
      if (contains(host, target)) return
      const trigger = anchor.value
      if (target instanceof Document || (trigger && contains(target, trigger))) close('scroll')
    },
  }

  /* ---------------------------------------------------------------- platform interest */

  // Native interest (or the polyfill's) arrives after the platform's own delay. The element's timer
  // decides for mouse and pen hover, so a native interest that comes early is canceled; long-press
  // and anything else the platform notices are accepted.
  on('interest', (event) => {
    const source = (event as InterestLike).source ?? null
    if (!source) return
    const cancel = () => event.preventDefault()
    if (suppressed === source || disabled(source)) return cancel()
    // Content scrolled under a still pointer: no hover interest yet (keyboard and long-press still count).
    if (unmoved?.source === source && pressing !== source && !source.matches(':focus-visible')) return cancel()
    if (lastTap?.source === source && performance.now() - lastTap.at < 1000) return cancel()
    if (openTimer && hovered === source && performance.now() < openAt - TIMER_SLACK) return cancel()
    window.clearTimeout(openTimer)
    openTimer = 0
    if (isOpen()) return
    const by: OpenedBy =
      pressing === source ? 'touch' : source.matches(':focus-visible') ? 'focus' : hovered === source ? 'hover' : 'other'
    nativeOpening = { source, instant: by === 'focus' || warm(host), by }
    // Unused when the platform ends up not showing the hint.
    window.setTimeout(() => (nativeOpening = null))
  })

  // The platform loses interest when the pointer leaves the trigger; the gap and keyboard focus
  // still count here. A long-press hint stays after the finger lifts (Chromium loses interest on the
  // touch's pointerleave) until the next tap, as with the interestfor polyfill.
  on('loseinterest', (event) => {
    if (interested() || (openedBy === 'touch' && isOpen())) event.preventDefault()
  })

  /* ---------------------------------------------------------------- toggling */

  on('beforetoggle', (event) => {
    if (event.newState === 'open') prepareOpen(event)
    else prepareClose(event)
  })

  on('toggle', () => {
    const nowOpen = isOpen()
    if (nowOpen === shown.value) return
    shown.value = nowOpen
    state('open', nowOpen)
    props.open = nowOpen
    if (!nowOpen) {
      anchoring.value = false
      anchorWatch?.disconnect()
      anchorWatch = undefined
    }
  })

  function prepareOpen(event: ToggleEvent) {
    // WebKit light-dismisses a hint when its own toggling invoker is pressed, then the click's
    // command opens it again: the press meant "close", so the reopening is canceled.
    const reopened = relightBy
    relightBy = null
    if (reopened && event.source === reopened.node && performance.now() - reopened.at < 1000 && event.cancelable) {
      event.preventDefault()
      return
    }
    const how = opening ?? nativeOpening ?? { source: null, instant: false, by: 'other' as const }
    nativeOpening = null
    const source = how.source ?? event.source ?? firstInvoker(host)
    const onConnect = openedOnConnect.delete(host)
    openedBy = how.by
    // Shown with a source (an invoker, the polyfill, this element): the browser anchors it.
    implicit.value = !!(how.source ?? event.source)
    anchor.value = source
    anchoring.value = true
    // Every opening, also a switch between triggers that merges into one open-to-open toggle.
    watchAnchor()
    // Instant: keyboard focus, the delay group, and hints that are open when the page loads.
    state('instant', how.instant || onConnect || warm(host))
    showShortcut(source)
    if (source) describe(source, host)
    writeDelays()
    // A close and a reopening in the same task merge into one open-to-open toggle, and the box
    // never changes size in between: measure the side again on every opening.
    if (supported) updateAnchor()
    else place()
    openingHint = host
    queueMicrotask(() => {
      if (openingHint === host) openingHint = null
    })
    // popover="hint" closes sibling hints natively; where the engine lacks it the element does.
    if (host.popover !== 'hint') {
      for (const other of controllers.values()) if (other !== controller) other.close('replaced')
    }
  }

  function prepareClose(event: ToggleEvent) {
    const reason =
      closing ??
      (performance.now() - lastEscape < 100 ? 'escape' : openingHint && openingHint !== host ? 'replaced' : null)
    // Closed by light dismiss (no source) during a press on an invoker that toggles it.
    const press = pressedInvoker
    if (!reason && !event.source && press && performance.now() - press.at < 1000 && toggles(press.node)) {
      relightBy = press
    }
    // Motion only when the pointer wandered off; every other close is instant.
    state('instant', reason !== null && reason !== 'pointer')
    if (reason === 'escape') suppressed = anchor.value
    // Only hover and focus hints start the delay group, and a scroll ends it: the triggers that slide
    // under the pointer next must wait for their delay.
    if (reason === 'scroll') lastClosed = -Infinity
    else if (interestDriven()) lastClosed = performance.now()
    window.clearTimeout(openTimer)
    window.clearTimeout(closeTimer)
    openTimer = 0
    releaseBridge()
  }

  /** A trigger removed while its hint shows takes the hint with it. */
  function watchAnchor() {
    const trigger = anchor.value
    anchorWatch?.disconnect()
    if (!trigger) return
    anchorWatch = new ResizeObserver(() => {
      if (trigger.isConnected) return
      if (hovered === trigger) hovered = null
      if (focused === trigger) focused = null
      close('replaced')
    })
    anchorWatch.observe(trigger)
  }

  /* ---------------------------------------------------------------- content and semantics */

  /**
   * The trigger's aria-keyshortcuts, formatted for the platform, in a <kbd> the element owns
   * (shortcut.ts). The first shortcut waits for the module; the hint's anchoring follows the new size.
   */
  function showShortcut(source: Element | null) {
    const keys = source?.getAttribute('aria-keyshortcuts')?.trim()
    if (shortcuts) return shortcuts.showShortcut(host, keys)
    // Only the module adds the node, so before it loads there is nothing to remove.
    if (!keys) return
    loadShortcuts().then(
      () => {
        if (!isOpen() || anchor.value !== source) return
        showShortcut(source)
        place()
      },
      // The label is decoration: the trigger's aria-keyshortcuts still announces the shortcut.
      () => {},
    )
  }

  /**
   * Native interest follows `delay` and `close-delay` through `interest-delay`. The interestfor
   * polyfill reads its delays from custom properties and fires events that can't be canceled, so
   * there they are set out of reach: hover and focus are the element's, and the polyfill keeps
   * only long-press, which ignores delays.
   */
  function writeDelays() {
    const key = `delay:${uid}`
    if (!host.id) return writeRule(root, key, null)
    const start = `${Math.max(0, props.delay)}ms`
    const end = `${Math.max(0, props.closeDelay)}ms`
    writeRule(
      root,
      key,
      `[interestfor="${CSS.escape(host.id)}"] { interest-delay-start: ${start}; interest-delay-end: ${end}; --interest-delay-start: ${POLYFILL_DELAY}; --interest-delay-end: ${POLYFILL_DELAY}; }`,
    )
  }

  /* ---------------------------------------------------------------- anchoring */

  function setStyle(property: string, value: string | null) {
    if (property.startsWith('margin-')) {
      // Removing a margin would bring back the mechanics' default offset: zero it instead.
      hostStyle(property, value ?? '0px')
      return
    }
    switch (property) {
      case '--anchor-width':
      case '--available-height':
        // Not published by this element.
        return
      case 'position-anchor': {
        // A named anchor resolves only in its own tree, never from a :host rule: reference it from
        // a rule in the hint's tree instead (docs/contracts/element-api.md §3.10).
        const named = value?.startsWith('--') ?? false
        hostStyle('position-anchor', named ? null : value)
        writeRule(root, `anchor:${uid}`, named && host.id ? `#${CSS.escape(host.id)} { position-anchor: ${value}; }` : null)
        return
      }
      case '--transform-origin':
        // "60px bottom" or "right 12px": the length is where the trigger's center meets the edge.
        hostStyle('--arrow-offset', value?.split(' ').find((part) => part.endsWith('px')) ?? null)
    }
    hostStyle(property, value)
  }

  function onSide(side: (typeof SIDES)[number]) {
    for (const name of SIDES) state(`side-${name}`, name === side)
  }

  // The mechanics' default offset faces block-start; the placement's own margin replaces it.
  hostStyle('margin-block-end', '0px')

  const { present } = usePresence(host, shown, { onState: (name, active) => state(name, active) })

  const { supported, update: updateAnchor } = useAnchor(host, anchor, {
    placement: () => props.placement,
    offset,
    active: () => anchoring.value || present.value,
    implicit,
    setStyle,
    onSide,
  })

  /** Space kept between a hint and the viewport edge it would otherwise touch. */
  const GUTTER = '8px'
  /** The axis across a side keyword (physical ones read in horizontal writing modes); none for other keywords. */
  function crossAxis(token: string) {
    if (/^(block-(start|end)|top|bottom|y-(start|end))$/.test(token)) return 'inset-inline'
    if (/^(inline-(start|end)|left|right|x-(start|end))$/.test(token)) return 'inset-block'
    return null
  }

  /**
   * A placement on one side of the trigger, centered on it, spans the whole cross axis of the
   * viewport, and the shift that keeps it on screen stops at the edge. Insets on that axis shrink the
   * area instead, so the hint keeps a gutter from the edge. Corner and spanning placements get none:
   * there an inset would move the hint away from its trigger.
   */
  function gutterOf(placement: string) {
    const tokens = placement.trim().toLowerCase().split(/\s+/).map((token) => token.replace(/^self-/, ''))
    const sides = tokens.filter((token) => crossAxis(token))
    const rest = tokens.filter((token) => !crossAxis(token))
    if (sides.length !== 1 || !rest.every((token) => token === 'center' || token === 'span-all')) return null
    return crossAxis(sides[0]!)
  }

  if (supported) {
    watchEffect(() => {
      const gutter = gutterOf(props.placement || 'block-start')
      // `auto`, not a removal: the mechanics' default gutter would come back.
      for (const property of ['inset-inline', 'inset-block'] as const) hostStyle(property, gutter === property ? GUTTER : 'auto')
    })
  }

  /**
   * Without CSS anchor positioning (older engines) the hint is placed once per opening above or
   * below its trigger, centered and kept in the viewport (anchor-fallback.ts, loaded only there).
   */
  function place() {
    if (supported) return
    loadingFallback ??= import('./anchor-fallback')
    loadingFallback.then(
      ({ fallbackPosition }) =>
        requestAnimationFrame(() => {
          const trigger = anchor.value
          if (!trigger?.isConnected || !isOpen()) return
          const position = fallbackPosition(host, trigger, props.placement, offset.value)
          hostStyle('inset', position.inset)
          onSide(position.side)
          setStyle('--transform-origin', position.origin)
        }),
      () => {},
    )
  }
  // Fetched while the pointer rests on the trigger, before the first opening needs it.
  place()

  /* ---------------------------------------------------------------- dismissal */

  // Escape closes the hint and nothing under it. The keydown is consumed, so a modal dialog behind
  // it stays open (native hints share a close-watcher group with the dialog and close both), and
  // Android's back gesture is left to the page.
  useDismiss(host, {
    enabled: shown,
    escape: true,
    outside: false,
    closeWatcher: false,
    onDismiss: () => close('escape'),
  })

  /* ---------------------------------------------------------------- lifecycle */

  watch(() => [props.delay, props.closeDelay], writeDelays)
  // A new position-area or offset moves the box without resizing it: measure the side again.
  watch(
    () => [props.placement, offset.value],
    () => {
      if (!isOpen()) return
      if (supported) updateAnchor()
      else place()
    },
  )

  // Moving the element closes its popover without events: notice it when it reconnects.
  reconnected.set(host, () => {
    if (!shown.value || isOpen()) return
    shown.value = false
    anchoring.value = false
    state('open', false)
    props.open = false
    if (interestDriven()) lastClosed = performance.now()
  })

  /**
   * Frameworks replace the hint's text (React sets textContent for a single string child), which
   * takes the element's shortcut node with it: put it back while the hint shows, and check again
   * whether the new words only repeat a trigger's name.
   */
  function ownMutation(record: MutationRecord) {
    const own = shortcuts?.ownShortcuts
    if (!own) return false
    const shortcut = host.querySelector(':scope > [data-part="shortcut"]')
    if (shortcut && own.has(shortcut) && record.target !== host && contains(shortcut, record.target)) return true
    const nodes = [...record.addedNodes, ...record.removedNodes]
    return record.target === host && nodes.length > 0 && nodes.every((node) => own.has(node))
  }
  const content = new MutationObserver((records) => {
    if (records.every(ownMutation)) return
    if (isOpen()) showShortcut(anchor.value)
    for (const trigger of triggersOf(host)) describe(trigger, host)
  })
  content.observe(host, { childList: true, characterData: true, subtree: true })

  controllers.set(host, controller)
  listen()
  writeDelays()
  for (const trigger of triggersOf(host)) describe(trigger, host)

  if (import.meta.env.DEV) {
    if (!host.id) warn('needs an id: triggers point at it with interestfor="<id>"')
    if (host.popover === 'auto') warn('popover="auto" closes open menus when the hint shows; leave the attribute out')
    if (host.querySelector('a[href], button, input, select, textarea, [tabindex], [contenteditable]')) {
      warn('holds interactive content, which a hint cannot reach by keyboard; use a pop-over hover card')
    }
    // Chromium's interest invokers; elsewhere the interestfor polyfill (or nothing) drives the triggers.
    const nativeInterest = typeof HTMLButtonElement !== 'undefined' && 'interestForElement' in HTMLButtonElement.prototype
    if (!nativeInterest && !(globalThis as { interestForPolyfillInstalled?: boolean }).interestForPolyfillInstalled) {
      warn('interest invokers are missing: hover and focus work, long-press needs webui.dev/polyfills')
    }
  }

  // Mounted by the interest that woke it, often in the middle of that pointerover or focusin, which
  // the delegated listeners added just now don't receive: pick up where that interest is. Firefox
  // updates :hover only after pointerover, so the pointer is checked again once it has landed.
  function pickUp() {
    if (isOpen()) return
    const triggers = triggersOf(host)
    const keyboard = triggers.find((trigger) => trigger.matches(':focus-visible'))
    // A tap leaves :hover behind in some engines; only a mouse or pen hovers.
    const underPointer = pointer.type === 'touch' ? undefined : triggers.find((trigger) => trigger.matches(':hover'))
    if (keyboard) controller.focus(keyboard)
    // Woken by content scrolling under a still pointer: hover starts once the pointer moves.
    else if (underPointer && scrolledRecently()) awaitMove(underPointer, controller, { clientX: pointer.x, clientY: pointer.y })
    else if (underPointer) controller.enter(underPointer)
    if (keyboard) controller.rewire(keyboard)
    else if (underPointer && unmoved?.source !== underPointer) controller.rewire(underPointer)
  }
  pickUp()
  const pickUpTimer = window.setTimeout(pickUp)

  onScopeDispose(() => {
    window.clearTimeout(pickUpTimer)
    controllers.delete(host)
    reconnected.delete(host)
    unlisten()
    window.clearTimeout(openTimer)
    window.clearTimeout(closeTimer)
    releaseBridge()
    anchorWatch?.disconnect()
    writeRule(root, `delay:${uid}`, null)
    writeRule(root, `anchor:${uid}`, null)
    content.disconnect()
    if (shown.value && interestDriven()) lastClosed = performance.now()
    // Leaving the document closed the popover without events: `open` follows it.
    if (props.open && !isOpen()) props.open = false
  })
}
