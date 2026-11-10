import {
  applyIntent,
  firstInvoker,
  intents,
  modality,
  openers,
  openMenu,
  ownerMenu,
  shallowRef,
  useElement,
  useMenu,
  usePopoverHost,
  useReducedMotion,
  useViewTransition,
  watch,
  type MenuIntent,
  type TransitionResult,
} from '@ui/core'
import type { DropdownMenu } from './schema'

/** The behavior: runs once per mount, in an effect scope the element owns (docs/plan.md §3.4). */
export default function behavior() {
  // Behavior of <dropdown-menu>. The host is the menu (role=menu through ElementInternals, and as an
  // attribute through `roleAttribute`) and a native popover, so the platform opens it from invokers,
  // light-dismisses it, closes one level on Escape, keeps a submenu's parent open (popover nesting)
  // and returns focus. This component adds what the APG menu button pattern needs on top:
  // - the menu (useMenu): items and their ARIA, the keyboard map with typeahead, checkable items,
  //   the cancelable `select` event, hover intent with a safe area towards an open submenu, closing
  //   every level after an activation or when focus leaves the tree;
  // - the popover host lifecycle (usePopoverHost): open state, presence, anchoring, aria-expanded and
  //   aria-haspopup on the elements that open it;
  // - ArrowDown/ArrowUp on the button to open with focus on the first or last item, focus return,
  //   and `morph`.
  // It renders nothing and never writes class or style on author nodes; the inline anchor-name on an
  // invoker (only while a closing menu can't use its implicit anchor) is the documented exception.

  const context = useElement<typeof DropdownMenu>()
  const { host, internals, props, state } = context

  /** For `:active-view-transition-type(dropdown-menu-morph)`, so the skin times only its own morphs. */
  const MORPH_TYPES = ['dropdown-menu-morph']
  /** The `view-transition-class` of the morphing pair, so the skin styles only its groups. */
  const MORPH_CLASS = 'dropdown-menu-morph'

  /* ------------------------------------------------------------------ the popover host */

  /** Opened from an item of another menu. */
  const submenu = shallowRef(false)
  watch(submenu, (on) => state('submenu', on), { immediate: true })
  /** Where focus goes once the open is confirmed. */
  let pendingIntent: MenuIntent | null = null
  /** Whether focus was inside the menu tree when it started closing, so it goes back to the opener. */
  let returnFocus = false
  let morphing = false

  const popover = usePopoverHost(context, {
    placement: () => props.placement.trim() || (submenu.value ? 'inline-end span-block-end' : 'block-end span-inline-end'),
    offset: () => props.offset.trim() || (submenu.value ? '2px' : '6px'),
    haspopup: 'menu',
    instant: () => morphing,
    onOpening: () => {
      const from = popover.source.value
      openers.set(host, from)
      submenu.value = ownerMenu(from) !== null
      // An opener that moves focus itself (openMenu) consumes its intent; otherwise the keyboard
      // lands on the first item, a pointer on the menu, and a submenu leaves focus on its item.
      pendingIntent = intents.get(host) ?? (modality() === 'keyboard' ? 'first' : submenu.value ? 'none' : 'menu')
      intents.delete(host)
      menu.refreshItems()
    },
    onClosing: () => {
      const active = document.activeElement
      returnFocus = !!active && (active === host || menu.inOwnTree(active))
      menu.stopHover()
    },
    onConfirm: ({ open, opened, closed }) => {
      if (opened && pendingIntent) {
        const active = document.activeElement
        // An opener that already moved focus onto an item (openMenu) keeps it there.
        if (!(active && menu.ownItem(active))) applyIntent(host, pendingIntent)
      }
      if (open) pendingIntent = null
      if (closed) restoreFocus()
    },
    onCommand: morph,
  })
  const { isOpen, source, toggles } = popover

  /**
   * The platform returns focus to the element focused before the menu opened, if focus is still
   * inside. Safari doesn't focus buttons on click and a press on the page drops focus to the body,
   * so the opener is focused here whenever focus was inside and nothing holds it now.
   */
  function restoreFocus() {
    if (!returnFocus) return
    returnFocus = false
    const active = document.activeElement
    if (active && active !== document.body && active.checkVisibility?.() !== false && !host.contains(active)) return
    const target = source.value
    if (target instanceof HTMLElement && target.isConnected && target.checkVisibility?.() !== false) target.focus({ preventScroll: true })
  }

  /* ------------------------------------------------------------------ the menu */

  const menu = useMenu(context, {
    isOpen,
    submenu,
    opener: source,
    // A press on the menu's own button focuses it first (Chromium, Firefox, Android): its command
    // closes the menu right after, so closing here would let that command open it again.
    keepsOpen: (next) => next === source.value || toggles.value.includes(next),
  })

  // Opened before the behavior loaded (a first tap on touch): it has already appeared, so it stays
  // instant until its next toggle recomputes that, and focus lands where the input says.
  if (isOpen.value) {
    source.value = openers.get(host) ?? firstInvoker(host, popover.invokers.value)
    submenu.value = ownerMenu(source.value) !== null
    state('instant', true)
    const intent = intents.get(host) ?? (modality() === 'keyboard' ? 'first' : submenu.value ? 'none' : 'menu')
    intents.delete(host)
    if (!host.contains(document.activeElement)) applyIntent(host, intent)
  }

  // The menu is named by what opened it, unless the author named it. Element reflection, so no ids.
  const reflectsLabels = 'ariaLabelledByElements' in internals
  watch(source, (node) => {
    if (!reflectsLabels) return
    const named = host.hasAttribute('aria-label') || host.hasAttribute('aria-labelledby')
    ;(internals as ElementInternals & { ariaLabelledByElements: Element[] | null }).ariaLabelledByElements = !named && node ? [node] : null
  })

  /* ------------------------------------------------------------------ the button */

  /** ArrowDown and ArrowUp on a button that opens this menu open it on the first or last item. */
  function onInvokerKeydown(event: KeyboardEvent) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const invoker = event.currentTarget as Element
    // Items that open submenus: their own menu's arrow keys move between items.
    if (ownerMenu(invoker)) return
    event.preventDefault()
    const intent: MenuIntent = event.key === 'ArrowDown' ? 'first' : 'last'
    if (host.matches(':popover-open')) applyIntent(host, intent)
    else openMenu(host, invoker, intent)
  }

  watch(
    toggles,
    (list, _, onCleanup) => {
      for (const node of list) node.addEventListener('keydown', onInvokerKeydown as EventListener)
      onCleanup(() => {
        for (const node of list) node.removeEventListener('keydown', onInvokerKeydown as EventListener)
      })
    },
    { immediate: true },
  )

  /* ------------------------------------------------------------------ morph */

  const reduced = useReducedMotion()
  const { run } = useViewTransition()

  function canMorph() {
    return props.morph && !morphing && !reduced.value && modality() !== 'keyboard' && typeof document.startViewTransition === 'function'
  }

  let classCount = 0

  /**
   * Gives `element` a `view-transition-class` while a morph runs, through a sheet adopted by its
   * root, so the skin's morph rules select only this pair (`::view-transition-group(*.name)`) and
   * never other named elements on the page. The group takes the class of the element it ends on,
   * so the button needs it as much as the menu does. An element without an `id` gets a temporary
   * one, as the core's morph names do. Returns a cleanup.
   */
  function setTransitionClass(element: Element, name: string) {
    const root = element.getRootNode()
    if (!(root instanceof Document || root instanceof ShadowRoot)) return () => {}
    const temporary = !element.id
    if (temporary) element.id = `${name}-${++classCount}`
    const id = element.id
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(`@layer ui.mechanics { #${CSS.escape(id)} { view-transition-class: ${name}; } }`)
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet]
    return () => {
      root.adoptedStyleSheets = root.adoptedStyleSheets.filter((entry) => entry !== sheet)
      if (temporary && element.id === id) element.removeAttribute('id')
    }
  }

  /**
   * With `morph`, a popover command from a button runs its change inside a view transition between
   * the button and the menu. Only commands still being dispatched can be taken over: a replay after
   * a lazy load already ran.
   */
  function morph(event: CommandEvent, opening: boolean) {
    if (event.eventPhase === Event.NONE || event.defaultPrevented || !canMorph()) return
    const invoker = event.source instanceof Element ? event.source : null
    const target = opening ? invoker : source.value
    // Submenus open in place; only a menu opened from a button grows out of it.
    if (!target?.isConnected || ownerMenu(target)) return
    event.preventDefault()
    morphing = true
    // Both ends carry the class (a group takes the class of the element it ends on), written in
    // document scope: a class from the shadow `:host` rule is tree-scoped and the skin's
    // `::view-transition-group(*.dropdown-menu-morph)` would not see it.
    const unclass = [setTransitionClass(target, MORPH_CLASS), setTransitionClass(host, MORPH_CLASS)]
    // explicit: assigned right below; the update runs after the old state is captured
    let result: TransitionResult | undefined
    result = run(
      () => {
        try {
          // explicit: showPopover() types its source as an HTMLElement; any element anchors
          if (opening) host.showPopover({ source: target as HTMLElement })
          else host.hidePopover()
        } catch {
          // Disconnected meanwhile.
        }
        if (host.matches(':popover-open') !== opening) result?.skipTransition()
      },
      { morph: opening ? [target, host] : [host, target], types: MORPH_TYPES },
    )
    // While the transition runs, hit testing lands on the document: a press or key finishes it first.
    const interrupt = new AbortController()
    const finish = () => result?.skipTransition()
    window.addEventListener('pointerdown', finish, { capture: true, passive: true, signal: interrupt.signal })
    window.addEventListener('keydown', finish, { capture: true, passive: true, signal: interrupt.signal })
    void result.finished.finally(() => {
      for (const cleanup of unclass) cleanup()
      interrupt.abort()
      morphing = false
      if (host.matches(':popover-open')) state('instant', false)
    })
  }
}
