import { computed, onScopeDispose, shallowRef, toValue, watch, type MaybeRefOrGetter } from '../reactivity'
import { useId } from '../context'
import type { ElementContext } from '../types'
import { useAnchor, type AnchorAlign, type AnchorSide } from './anchor'
import { setDocumentRule } from './document-rules'
import { firstInvoker, invokersOf, kindOf, watchInvokers } from './invokers'
import { keyboardInitiated, trackModality } from './modality'
import { usePresence } from './presence'

/** What `usePopoverHost` needs from the element context. */
export type PopoverHostContext = Pick<ElementContext, 'host' | 'state' | 'setVar' | 'hostStyle' | 'on' | 'onCommand'>

/** A `beforetoggle` as the host saw it. */
export interface PopoverToggle {
  /** The toggle event (or the replayed one after a lazy mount). */
  readonly event: ToggleEvent
  /** Whether the event is still being dispatched: a replay after a lazy mount already landed. */
  readonly live: boolean
  /** What the toggle names as its source: `ToggleEvent.source`, else the command or `setSource()`. */
  readonly from: Element | null
}

export interface PopoverHostOptions {
  /** `position-area` keywords. Default `block-end span-inline-end`. */
  placement?: MaybeRefOrGetter<string | null | undefined>
  /** Gap to the anchor: a CSS length, or pixels as a number or a bare number string (`"8"`). */
  offset?: MaybeRefOrGetter<string | number | null | undefined>
  flip?: MaybeRefOrGetter<boolean | undefined>
  matchWidth?: MaybeRefOrGetter<boolean | undefined>
  /** Whether the anchored presentation applies (for example: not while shown as a sheet). Default `true`. */
  anchored?: MaybeRefOrGetter<boolean | undefined>
  /**
   * Mirror the placement's inline keywords in a subtree whose direction differs from the root's
   * (`useAnchor`'s `direction`). Default `'auto'`.
   */
  direction?: MaybeRefOrGetter<'auto' | 'ltr' | 'rtl' | null | undefined>
  /**
   * The anchor for an opening, from what the toggle names (`from`). Default: `from`, else the first
   * invoker that opens the host, else its first interest invoker.
   */
  sourceOf?: (from: Element | null, invokers: readonly Element[]) => Element | null
  /** Extra time the open or close must not animate (a morph running). Keyboard-initiated ones never animate. */
  instant?: () => boolean
  /** Writes `aria-haspopup` with this value on opener invokers that lack it (a menu button: `menu`). */
  haspopup?: string
  /** Also receives every anchoring write (`--transform-origin`, margins, …) after the host applied it. */
  onStyle?: (property: string, value: string | null) => void
  /** Runs in `beforetoggle` for an opening, after the source is known. */
  onOpening?: (toggle: PopoverToggle) => void
  /** Runs in `beforetoggle` for a closing of an open host. */
  onClosing?: (toggle: PopoverToggle) => void
  /** Runs at the end of every `beforetoggle`, opening, closing or neither (per-toggle state resets). */
  onBeforeToggle?: (toggle: PopoverToggle) => void
  /** Runs when the state is confirmed (next frame, `toggle`, or a replay), with what changed. */
  onConfirm?: (change: { open: boolean; opened: boolean; closed: boolean }) => void
  /** Runs once the host stopped being present (the exit animations ended). */
  onGone?: () => void
  /** Popover commands on the host, after the source was recorded: a morph can take the command over. */
  onCommand?: (event: CommandEvent, opening: boolean) => void
  /** Warns when an anchored opening has no anchor at all (it is centered then). */
  onUnanchored?: () => void
}

/** Bare numbers are pixels, like an `offset="12"` attribute. */
function lengthOf(value: string | number | null | undefined) {
  if (typeof value === 'number') return value
  const text = value?.trim() ?? ''
  return /^-?(?:\d+\.?\d*|\.\d+)$/.test(text) ? `${text}px` : text
}

/** Sources of programmatic opens, for engines whose `showPopover()` ignores `{ source }`. */
const openingSources = new WeakMap<Element, Element>()

/**
 * Records what `host` is being opened from, right before `host.showPopover({ source })`, for engines
 * whose `ToggleEvent` has no `source`. The host's `beforetoggle` consumes it.
 */
export function setOpeningSource(host: Element, source: Element | null) {
  if (source) openingSources.set(host, source)
  else openingSources.delete(host)
}

const SIDES: readonly AnchorSide[] = ['top', 'right', 'bottom', 'left']
const ALIGNS: readonly AnchorAlign[] = ['start', 'center', 'end']

/**
 * The lifecycle every popover host element shares (the host carries the `popover` attribute):
 *
 * - **Open state:** `:popover-open` is the source of truth. A toggle the person starts lands only
 *   after the `beforetoggle` listeners and their microtasks have run, so `isOpen` turns on
 *   optimistically there, and is confirmed on the next frame (before it paints) and on `toggle`.
 *   `shown` is the confirmed state: an open that a listener cancels never shows as expanded.
 * - **Presence:** `starting` (set synchronously in `beforetoggle`, so the first style is the
 *   entrance's), `ending` while the exit animations run, `open`, and `instant` for
 *   keyboard-initiated toggles. A closed popover stays rendered and in place while it leaves.
 * - **Anchoring:** `useAnchor` with the opening's source. The platform drops the implicit anchor on
 *   hide, so a leaving host names its anchor instead, through a document-scoped rule keyed by
 *   `:state(anchor-…)` (declare `anchor-*`). Placements mirror in mixed-direction subtrees, the
 *   mechanics' default offset is zeroed (`resetMargin`), a host with no anchor at all is centered,
 *   and `side-*` / `align-*` states follow the resolved position.
 * - **Invokers:** tracked as the page changes; `aria-expanded` (and optionally `aria-haspopup`) on
 *   the ones that open it, taken back on unmount.
 */
export function usePopoverHost(context: PopoverHostContext, options: PopoverHostOptions = {}) {
  const { host, state, setVar, hostStyle, on, onCommand } = context
  trackModality()
  const supported = typeof CSS !== 'undefined' && CSS.supports('anchor-name: --a') && CSS.supports('position-area: block-end')

  /* ------------------------------------------------------------ invokers */

  const invokers = shallowRef<Element[]>([])
  const refreshInvokers = () => {
    const next = invokersOf(host)
    const current = invokers.value
    if (next.length !== current.length || next.some((node, index) => node !== current[index])) invokers.value = next
  }
  refreshInvokers()
  // Invokers a framework renders, removes or retargets later.
  onScopeDispose(watchInvokers(host, refreshInvokers))
  const toggles = computed(() => invokers.value.filter((node) => kindOf(node, host) === 'toggle'))

  /* ------------------------------------------------------------ open state */

  const isOpen = shallowRef(host.matches(':popover-open'))
  let confirmed = isOpen.value
  const shown = shallowRef(confirmed)

  const confirm = () => {
    // Removed from the page: the platform hid it, and some engines say so with toggle events.
    if (!host.isConnected) return
    const open = host.matches(':popover-open')
    const opened = open && !confirmed
    const closed = !open && confirmed
    confirmed = open
    isOpen.value = open
    shown.value = open
    options.onConfirm?.({ open, opened, closed })
  }

  /** Hides the host, if it is open. */
  const hide = () => {
    try {
      if (host.matches(':popover-open')) host.hidePopover()
    } catch {
      // Already being hidden.
    }
  }

  /** While leaving: the platform drops the implicit anchor on hide, so the anchor is named instead. */
  const leaving = shallowRef(false)

  const presence = usePresence(host, isOpen, {
    // `ending` keeps the host rendered: only for a real close, never for an open that was canceled.
    onState: (name, active) => state(name, active && (name !== 'ending' || leaving.value)),
  })
  watch(isOpen, (open) => state('open', open), { immediate: true })

  /* ------------------------------------------------------------ anchoring */

  /** What the host grows out of: the invoker or source that opened it, else its first opener. */
  const source = shallowRef<Element | null>(null)
  /** Whether it was shown with `source` as its source, so the browser anchors it implicitly. */
  const implicit = shallowRef(false)
  const anchorKey = `anchor-${useId()}`

  const writeStyle = (property: string, value: string | null) => {
    if (property === 'position-anchor') {
      // A named `position-anchor` resolves only in document scope (docs/contracts/element-api.md §3.10).
      const named = value?.startsWith('--') ? value : null
      setDocumentRule(host, anchorKey, named ? `position-anchor: ${named};` : null)
      state(anchorKey, named !== null)
      hostStyle(property, named ? null : value)
    } else if (property.startsWith('--')) setVar(property as `--${string}`, value)
    else hostStyle(property, value)
    options.onStyle?.(property, value)
  }
  onScopeDispose(() => setDocumentRule(host, anchorKey, null))

  const anchoredNow = computed(() => presence.present.value && (toValue(options.anchored) ?? true))
  const anchor = useAnchor(host, source, {
    placement: () => toValue(options.placement) || 'block-end span-inline-end',
    offset: () => lengthOf(toValue(options.offset)),
    flip: () => toValue(options.flip),
    matchWidth: () => toValue(options.matchWidth),
    active: anchoredNow,
    implicit: () => implicit.value && !leaving.value,
    direction: () => (options.direction === undefined ? 'auto' : toValue(options.direction)),
    // The mechanics' default offset (for an open before the component mounted) must not outlive the placement.
    resetMargin: '0px',
    setStyle: writeStyle,
  })

  // The resolved side and alignment, as states; none while not anchored (a sheet).
  watch(
    [anchor.side, anchor.align, () => toValue(options.anchored) ?? true],
    ([side, align, anchored]) => {
      for (const name of SIDES) state(`side-${name}`, anchored && name === side)
      for (const name of ALIGNS) state(`align-${name}`, anchored && name === align)
    },
    { immediate: true },
  )

  // No anchor at all (no invoker, shown without a source): centered rather than at its static position.
  const unanchored = computed(() => anchoredNow.value && supported && !source.value)
  watch(unanchored, (centered) => {
    hostStyle('inset', centered ? '0' : null)
    hostStyle('margin', centered ? 'auto' : null)
  })

  /* ------------------------------------------------------------ toggles */

  /** The source of the next opening, from a popover command (for engines without `ToggleEvent.source`). */
  let pendingSource: Element | null = null

  const instant = () => keyboardInitiated() || (options.instant?.() ?? false)

  on('beforetoggle', (raw) => {
    const event = raw as ToggleEvent & { readonly source?: Element | null }
    // Replayed after a lazy load, the event has finished dispatching and the change has landed.
    const live = event.eventPhase !== Event.NONE
    refreshInvokers()
    if (event.newState === 'open') {
      const from = event.source ?? openingSources.get(host) ?? pendingSource
      source.value = options.sourceOf ? options.sourceOf(from, invokers.value) : (from ?? firstInvoker(host, invokers.value))
      implicit.value = from !== null
      leaving.value = false
      if (live) {
        state('instant', instant())
        // The browser styles the popover inside showPopover(), before any watcher: start now.
        if (!presence.present.value && !state('instant')) presence.prepare()
        isOpen.value = true
        if (!source.value && supported && (toValue(options.anchored) ?? true)) options.onUnanchored?.()
      }
      options.onOpening?.({ event, live, from })
    } else if (host.matches(':popover-open')) {
      if (live) {
        state('instant', instant())
        // Leaving: stay rendered, in place, while the exit animations run. Only once presence has
        // seen it open: a popover shown and hidden within one task has nothing to animate out.
        if (presence.present.value && !(options.instant?.() ?? false)) {
          leaving.value = true
          state('ending', true)
        }
        isOpen.value = false
      }
      options.onClosing?.({ event, live, from: null })
    }
    options.onBeforeToggle?.({ event, live, from: null })
    pendingSource = null
    openingSources.delete(host)
    if (live) requestAnimationFrame(confirm)
    else confirm()
  })
  on('toggle', confirm)

  watch(
    () => presence.present.value,
    (present) => {
      if (present) return
      leaving.value = false
      options.onGone?.()
    },
    { flush: 'post' },
  )

  /** Popover commands record the source for engines without `ToggleEvent.source`. */
  const onPopoverCommand = (event: CommandEvent) => {
    const opening = !host.matches(':popover-open')
    if (event.command === (opening ? 'hide-popover' : 'show-popover')) return
    if (opening) pendingSource = event.source instanceof Element ? event.source : null
    options.onCommand?.(event, opening)
  }
  for (const command of ['toggle-popover', 'show-popover', 'hide-popover']) onCommand(command, onPopoverCommand)

  /* ------------------------------------------------------------ invoker states */

  /** Invokers this host wrote aria-expanded and aria-haspopup on. */
  const expanded = new Set<Element>()
  const haspopup = new Set<Element>()
  watch(
    [shown, toggles],
    ([open, list]) => {
      // An invoker retargeted to another popover, or no longer an opener, loses the state.
      for (const node of expanded) {
        if (list.includes(node)) continue
        expanded.delete(node)
        node.removeAttribute('aria-expanded')
      }
      for (const node of haspopup) {
        if (list.includes(node)) continue
        haspopup.delete(node)
        if (node.getAttribute('aria-haspopup') === options.haspopup) node.removeAttribute('aria-haspopup')
      }
      for (const node of list) {
        node.setAttribute('aria-expanded', String(open))
        expanded.add(node)
        if (options.haspopup && !node.hasAttribute('aria-haspopup')) {
          node.setAttribute('aria-haspopup', options.haspopup)
          haspopup.add(node)
        }
      }
    },
    { immediate: true },
  )

  // Removed from the page: the invokers no longer control anything, so nothing written on them stays.
  onScopeDispose(() => {
    for (const node of expanded) node.removeAttribute('aria-expanded')
    for (const node of haspopup) if (node.getAttribute('aria-haspopup') === options.haspopup) node.removeAttribute('aria-haspopup')
    expanded.clear()
    haspopup.clear()
  })

  return {
    /** Whether the host is open, set optimistically in `beforetoggle` and confirmed after. */
    isOpen,
    /** The confirmed open state (for aria-expanded). */
    shown,
    /** What the host is anchored to. */
    source,
    /** Whether the host was shown with `source`, so the browser anchors it implicitly. */
    implicit,
    /** Whether the host is leaving (closed, exit animations running). */
    leaving,
    presence,
    anchor,
    /** Whether CSS anchor positioning is available. */
    supported,
    /** Invokers of the host, in document order, and the ones that open it. */
    invokers,
    toggles,
    refreshInvokers,
    /** Confirms the open state now. */
    confirm,
    hide,
    /** Records the source of the next opening (for a `showPopover()` from code, a long press). */
    setSource: (element: Element | null) => setOpeningSource(host, element),
  }
}
