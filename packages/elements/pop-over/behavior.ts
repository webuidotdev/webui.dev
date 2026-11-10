import {
  computed,
  effectScope,
  kindOf,
  modality,
  onScopeDispose,
  shallowRef,
  useAdaptive,
  useDismiss,
  useElement,
  useLongPress,
  usePopoverHost,
  useReducedMotion,
  useViewTransition,
  watch,
  type TransitionResult,
} from '@ui/core'
import type { PopOver } from './schema'

/** The behavior: runs once per mount, in an effect scope the element owns (docs/plan.md §3.4). */
export default function behavior() {
  // Behavior of <pop-over>. The host is the popover, so the platform opens and closes it, light
  // dismisses it, closes it on Escape, stacks nested popovers and returns focus. This component adds
  // what the platform leaves out:
  // - the popover host lifecycle (usePopoverHost): the open state, presence (starting and ending),
  //   anchoring (placement, offset, flip, side and align states, --transform-origin), and
  //   aria-expanded on the invokers;
  // - the sheet presentation (`adaptive`): a scroll-snap sheet dismissed by dragging it down, whose
  //   gestures load as a separate chunk the first time a sheet is needed (sheet.ts);
  // - `morph`: a view transition out of the invoker, and back into it;
  // - hover cards: long-press on touch, Escape and outside presses for manual popovers, and
  //   aria-details where interest invokers are polyfilled;
  // - reflecting `open`.
  // It renders nothing and never writes class or style on author nodes; the inline anchor-name on
  // an invoker (only while no implicit anchor exists) is the documented exception (§1.1).

  const { host, root, props, state, setVar, hostStyle, on, onCommand, slotted, part, warn } = useElement<typeof PopOver>()

  /** Engines without anchor positioning use the sheet below this width, the centered popover above. */
  const NARROW = '(width < 40rem)'
  /** For `:active-view-transition-type(pop-over-morph)`, so the skin times only its own morphs. */
  const MORPH_TYPES = ['pop-over-morph']

  const anchoring = CSS.supports('anchor-name: --a') && CSS.supports('position-area: block-end')
  const nativeInterest = 'interestForElement' in HTMLButtonElement.prototype

  /* ------------------------------------------------------------------ anatomy */

  const children = slotted()
  /** The surface: the first element child that isn't a part. */
  const panel = computed(
    () => children.value.find((node): node is HTMLElement => node instanceof HTMLElement && !node.hasAttribute('data-part')) ?? null,
  )

  /* ------------------------------------------------------------------ presentation */

  const sheet = useAdaptive(() => props.adaptive.trim() || (anchoring ? '' : NARROW))
  const reduced = useReducedMotion()

  /* ------------------------------------------------------------------ the popover host */

  /** Set by the interest event (or long press) that precedes an opening. */
  let pendingInterest = false
  const openedByInterest = shallowRef(false)
  /** Safari skips the popover focusing steps: focus the `[autofocus]` element once the open is confirmed. */
  let focusOnOpen = false
  let morphing = false

  /** Hover cards never take focus; everything else follows the popover focusing steps. */
  function focusAutofocus() {
    const active = document.activeElement
    if (active && host.contains(active)) return
    host.querySelector<HTMLElement>('[autofocus]')?.focus()
  }

  const popover = usePopoverHost(
    { host, state, setVar, hostStyle, on, onCommand },
    {
      placement: () => props.placement,
      offset: () => props.offset,
      flip: () => props.flip,
      matchWidth: () => props.matchWidth,
      anchored: () => !sheet.value,
      instant: () => morphing,
      // The companion of --anchor-width, for arrows on inline sides; measured with it (on open and resize).
      onStyle: (property, value) => {
        if (property !== '--anchor-width') return
        const height = value === null ? undefined : source.value?.getBoundingClientRect().height
        setVar('--anchor-height', height === undefined ? null : `${Math.round(height * 100) / 100}px`)
      },
      onOpening: ({ live }) => {
        openedByInterest.value = pendingInterest
        if (live) focusOnOpen = !pendingInterest
      },
      onBeforeToggle: () => {
        pendingInterest = false
      },
      onConfirm: ({ open, opened }) => {
        // `open` keeps what the author asked for when the host left the page (not confirmed then).
        if (props.open !== open) props.open = open
        if (!open) return
        settleSheet()
        if (opened && focusOnOpen) focusAutofocus()
        focusOnOpen = false
      },
      onGone: () => {
        ready.value = false
        state('dragging', false)
      },
      onCommand: morph,
      onUnanchored: () =>
        warn('opened without an anchor, so it is centered. Add an invoker (commandfor, popovertarget, interestfor) or call showPopover({ source }).'),
    },
  )
  const { isOpen, source, invokers, hide } = popover
  const interestInvokers = computed(() => invokers.value.filter((node) => kindOf(node, host) === 'interest'))

  // Opened before the behavior loaded (open at load, or a first click on touch): it doesn't animate now.
  if (isOpen.value) {
    if (!props.open) props.open = true
    state('instant', true)
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!morphing) state('instant', false)
      }),
    )
  }

  /* ------------------------------------------------------------------ sheet presentation */

  const track = part('sheet-track')
  // explicit: the template always has its default slot
  const slot = root.querySelector('slot') as HTMLSlotElement
  /** Settled at the open detent: the snap engine and the mouse drag only run from then on. */
  const ready = shallowRef(false)

  /** Puts the sheet at its open detent: the panel's end at the viewport's end, the end of the scroll range. */
  function settleSheet() {
    if (!sheet.value || ready.value || !host.matches(':popover-open')) return
    host.scrollTop = host.scrollHeight
    ready.value = true
  }

  watch(
    sheet,
    (isSheet) => {
      state('sheet', isSheet)
      ready.value = false
      settleSheet()
    },
    { immediate: true },
  )

  // The gestures load once, the first time the sheet presentation applies, and run in a scope that
  // stops with the component.
  const sheetScope = effectScope()
  let sheetLoading = false
  watch(
    sheet,
    (isSheet) => {
      if (!isSheet || sheetLoading) return
      sheetLoading = true
      import('./sheet').then(
        ({ useSheet }) => {
          if (sheetScope.active) sheetScope.run(() => useSheet(host, { track, slot, ready, reduced, state, hide }))
        },
        (error: unknown) => {
          sheetLoading = false
          console.error('[pop-over] failed to load the sheet presentation', error)
        },
      )
    },
    { immediate: true },
  )
  onScopeDispose(() => sheetScope.stop())

  /** Keys that scroll the sheet toward its closed position. */
  const UP_KEYS = new Set(['ArrowUp', 'PageUp', 'Home'])
  const EDITABLE = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])'

  /** Whether a scroller between `node` and the host can still scroll up, so the key belongs to it. */
  function innerScrollsUp(node: Element) {
    for (let el: Element | null = node; el && el !== host; el = el.parentElement) {
      if (el.scrollTop > 0 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return true
    }
    return false
  }

  // In the sheet, the host is the nearest scroller of every control in the panel: ArrowUp, PageUp,
  // Home and Shift+Space would scroll it to its closed position. They move nothing else here, so
  // the sheet stays open; fields, selects and widgets that handle the key keep it.
  on('keydown', (event) => {
    const key = event as KeyboardEvent
    if (!sheet.value || !isOpen.value || key.defaultPrevented || key.altKey || key.ctrlKey || key.metaKey) return
    if (!UP_KEYS.has(key.key) && !(key.key === ' ' && key.shiftKey)) return
    const target = key.composedPath()[0]
    if (!(target instanceof Element) || target.closest(EDITABLE)) return
    if (key.key === ' ' && target.closest('button, summary, a[href], [role="button"], [role="checkbox"], [role="switch"]')) return
    if (innerScrollsUp(target)) return
    key.preventDefault()
  })

  // The sheet covers the page and blocks pointer input to it: focus leaving it (Tab past its last
  // control) closes it, rather than moving on to controls under the dimmed page.
  on('focusout', (event) => {
    if (!sheet.value || !isOpen.value) return
    const next = (event as FocusEvent).relatedTarget
    if (!(next instanceof Element) || host.contains(next)) return
    // Into a nested popover or a dialog above the sheet: still inside, as far as the person can see.
    const layer = next.closest(':popover-open, dialog[open]')
    if (layer && layer !== host && !layer.contains(host)) return
    hide()
  })

  // A press outside the panel (on the dimmed area) light-dismisses, as outside presses do natively.
  on('click', (event) => {
    if (!sheet.value || !isOpen.value || host.popover === 'manual') return
    const surface = panel.value
    if (!surface || !event.composedPath().includes(surface)) hide()
  })

  /* ------------------------------------------------------------------ morph */

  const { run } = useViewTransition()

  function canMorph() {
    // Engines without view transitions get the module's FLIP fallback.
    return props.morph && !morphing && !reduced.value && modality() !== 'keyboard'
  }

  /**
   * With `morph`, a popover command from an invoker runs its change inside a view transition between
   * the invoker and the panel. Only commands still being dispatched can be taken over: a replay
   * after a lazy load already ran.
   */
  function morph(event: CommandEvent, opening: boolean) {
    if (event.eventPhase === Event.NONE || event.defaultPrevented || !canMorph()) return
    const invoker = event.source instanceof Element ? event.source : null
    const surface = panel.value
    const target = opening ? invoker : source.value
    if (!surface || !target?.isConnected) return
    event.preventDefault()
    morphing = true
    // explicit: assigned right below; the update runs after the old state is captured
    let result: TransitionResult | undefined
    result = run(
      () => {
        try {
          // explicit: showPopover() types its source as an HTMLElement; any element anchors
          if (opening) host.showPopover({ source: target as HTMLElement })
          else host.hidePopover()
        } catch {
          // Disconnected meanwhile: nothing to show or hide.
        }
        // A beforetoggle listener canceled it: there is nothing to morph into.
        if (host.matches(':popover-open') !== opening) result?.skipTransition()
        else if (opening) settleSheet()
      },
      { morph: opening ? [target, () => panel.value] : [surface, target], types: MORPH_TYPES },
    )
    // While the transition runs, hit testing lands on the document, so a press would light-dismiss
    // the popover it is growing into. Any press or key finishes the morph at once instead: the
    // release then lands on the real panel, and the platform sees no outside press.
    const interrupt = new AbortController()
    const finish = () => result?.skipTransition()
    window.addEventListener('pointerdown', finish, { capture: true, passive: true, signal: interrupt.signal })
    window.addEventListener('keydown', finish, { capture: true, passive: true, signal: interrupt.signal })
    void result.finished.finally(() => {
      interrupt.abort()
      morphing = false
      if (host.matches(':popover-open')) state('instant', false)
    })
  }

  /* ------------------------------------------------------------------ hover cards */

  on('interest', (event) => {
    popover.setSource((event as Event & { readonly source?: Element | null }).source ?? null)
    pendingInterest = true
  })

  // Touch: a long press on an interest invoker opens the card (browsers show a context menu instead).
  watch(
    interestInvokers,
    (list, _, onCleanup) => {
      const scope = effectScope(true)
      scope.run(() => {
        for (const invoker of list) {
          useLongPress(invoker, {
            onLongPress: () => {
              if (host.matches(':popover-open')) return
              popover.setSource(invoker)
              pendingInterest = true
              try {
                // explicit: showPopover() types its source as an HTMLElement; any element anchors
                host.showPopover({ source: invoker as HTMLElement })
              } catch {
                // Not a popover right now.
              }
            },
          })
        }
      })
      onCleanup(() => scope.stop())
    },
    { immediate: true },
  )

  // Manual popovers opened by interest (and `hint` where it is unsupported) still close on Escape and
  // on a press outside, as WCAG 1.4.13 requires. Auto and hint popovers do this natively.
  useDismiss(host, {
    enabled: () => isOpen.value && openedByInterest.value && host.popover === 'manual',
    ignore: () => [source.value],
    onDismiss: hide,
  })

  // Native interest invokers expose the card through aria-details; the polyfill path gets the attribute.
  /** Invokers this element wrote aria-details on, so it can take the attribute back. */
  const detailed = new Set<Element>()
  watch(
    interestInvokers,
    (list) => {
      for (const node of detailed) {
        if (list.includes(node)) continue
        detailed.delete(node)
        if (node.getAttribute('aria-details') === host.id) node.removeAttribute('aria-details')
      }
      if (nativeInterest || !host.id) return
      for (const node of list) {
        if (node.hasAttribute('aria-details') || node.hasAttribute('aria-describedby')) continue
        node.setAttribute('aria-details', host.id)
        detailed.add(node)
      }
    },
    { immediate: true },
  )

  // Removed from the page: nothing written on the invokers stays. Mounting again writes it afresh.
  onScopeDispose(() => {
    for (const node of detailed) if (node.getAttribute('aria-details') === host.id) node.removeAttribute('aria-details')
    detailed.clear()
  })
}
