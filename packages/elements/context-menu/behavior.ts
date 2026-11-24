import {
  applyIntent,
  computed,
  modality,
  onScopeDispose,
  openers,
  setDocumentRule,
  shallowRef,
  useAnchor,
  useElement,
  useId,
  useMenu,
  usePresence,
  watch,
  type AnchorAlign,
  type AnchorSide,
  type MenuIntent,
} from '@ui/core'
import { copyOf } from './preview'
import { handlers, pressing, requests, type OpenRequest } from './triggers'
import type { ContextMenu } from './schema'

/** The behavior: runs once per mount, in an effect scope the element owns (docs/plan.md §3.4). */
export default function behavior() {
  // Behavior of <context-menu>. The host is the menu (role=menu through ElementInternals) and a
  // native popover, so the platform light-dismisses it, closes it on Escape, keeps a submenu's
  // parent open (popover nesting) and returns focus. The region's triggers live in the element class
  // (triggers.ts) and hand this component an open request; this component adds:
  // - placement: at the pointer (a right-click), anchored to the focused element (the keyboard), or
  //   next to a lifted preview of the pressed item (a touch long-press);
  // - the preview: a copy of the pressed item in [data-part=preview], fixed over the item;
  // - the menu itself (useMenu, shared with <dropdown-menu>): the keyboard map, typeahead, checkable
  //   items, submenus with hover intent and a safe area, the cancelable `select` event (with the target);
  // - press, drag and release: a long press or a held right button slides onto an item and lets go;
  // - presence (starting/ending), focus return, and closing on scroll in the detached placements.
  // It renders nothing and never writes class or style on author nodes; the inline anchor-name on
  // an anchor (only while a closing menu can't use its implicit anchor) is the documented exception,
  // and so is the copy of the target it puts in the preview.

  const context = useElement<typeof ContextMenu>()
  const { host, internals, props, state, setVar, hostStyle, on } = context

  type Intent = MenuIntent
  type Point = { x: number; y: number }

  const SIDES: readonly AnchorSide[] = ['top', 'right', 'bottom', 'left']
  const ALIGNS: readonly AnchorAlign[] = ['start', 'center', 'end']
  /** How far a held right button or finger must travel before letting go picks the item under it. */
  const RELEASE_DISTANCE = 4

  const anchoring = CSS.supports('anchor-name: --a') && CSS.supports('position-area: block-end')
  const tries = CSS.supports('position-try-fallbacks: --a')

  /* ------------------------------------------------------------------ items */

  /** The optional preview part: the first `[data-part=preview]` child. */
  const previewPart = shallowRef<HTMLElement | null>(null)

  /* ------------------------------------------------------------------ open state */

  // `:popover-open` is the source of truth. A toggle lands only after the beforetoggle listeners
  // and their microtasks have run, so the state is set optimistically there, then confirmed on the
  // next frame (before it paints) and on `toggle`.
  const isOpen = shallowRef(host.matches(':popover-open'))
  let confirmed = isOpen.value

  const menu = useMenu(context, {
    isOpen,
    detail: () => ({ target: props.target }),
    // Tab closes the whole menu and moves focus on, as the APG menu pattern asks.
    closeOnTab: true,
    // Shift+F10 and the Menu key inside the menu do nothing: the menu is already open.
    swallowKey: (event) => (event.key === 'F10' && event.shiftKey) || event.key === 'ContextMenu',
    observe: ['data-part'],
    // Native context menus highlight nothing until the pointer really moves: the first move after
    // opening only records where the pointer rests.
    resting: 'first-move',
    // The copy the element puts in the preview doesn't change the items.
    ignoreMutations: (records) => {
      const preview = previewPart.value
      return !!preview && records.every((record) => record.target === preview || preview.contains(record.target))
    },
    onRefresh: () => {
      const preview = host.querySelector<HTMLElement>(':scope > [data-part="preview"]')
      if (preview !== previewPart.value) previewPart.value = preview
    },
  })
  const { inOwnTree, closeAll } = menu
  /** Where focus goes once the open is confirmed. */
  let pendingIntent: Intent | null = null
  /** Whether focus was inside the menu tree when it started closing, so it goes back. */
  let returnFocus = false
  /** Where focus goes back to: the focused element for the keyboard, else what had focus before. */
  let restoreTarget: Element | null = null

  function confirm() {
    if (!host.isConnected) return
    const open = host.matches(':popover-open')
    const opened = open && !confirmed
    const closed = !open && confirmed
    confirmed = open
    isOpen.value = open
    if (opened && pendingIntent) {
      // Keys pressed before this frame may have moved focus on, even into a submenu: it stays there.
      const active = document.activeElement
      if (!(active && active !== host && inOwnTree(active))) applyIntent(host, pendingIntent)
    }
    if (open) pendingIntent = null
    if (closed || (!open && returnFocus)) restoreFocus()
    // Checked on every confirmation: a close can land before the open was confirmed.
    if (!open && props.target !== null) props.target = null
  }

  /**
   * The platform returns focus to the element focused before the menu opened, if focus is still
   * inside. Safari doesn't focus on a click and a press on the page drops focus to the body, so
   * the element focuses that one here whenever focus was inside and nothing holds it now.
   */
  function restoreFocus() {
    if (!returnFocus) return
    returnFocus = false
    const active = document.activeElement
    if (active && active !== document.body && active.checkVisibility?.() !== false && !host.contains(active)) return
    const target = restoreTarget
    restoreTarget = null
    if (target instanceof HTMLElement && target.isConnected && target.checkVisibility?.() !== false) target.focus({ preventScroll: true })
  }

  const presence = usePresence(host, isOpen, {
    // `ending` keeps the host rendered: only for a real close, never for an open that was canceled.
    onState: (name, active) => state(name, active && (name !== 'ending' || leaving.value)),
  })
  watch(isOpen, (open) => state('open', open), { immediate: true })

  /* ------------------------------------------------------------------ placement */

  type Mode = 'pointer' | 'anchored' | 'preview'
  /** Where the menu is: at a point, anchored to an element, or next to the preview. */
  const mode = shallowRef<Mode>('anchored')
  /** What the menu is anchored to in the anchored and preview placements. */
  const anchor = shallowRef<Element | null>(null)
  /** Whether it was shown with `anchor` as its source, so the browser anchors it implicitly. */
  const implicit = shallowRef(false)
  /** While leaving: the platform drops the implicit anchor on hide, so the anchor is named instead. */
  const leaving = shallowRef(false)
  /** The open request's point, and the touch that is still down after a long press. */
  let point: Point = { x: 0, y: 0 }
  let heldPointer: number | null = null
  /** The mouse button still down from the press that opened the menu (macOS and Linux), until it is released. */
  let heldButton: number | null = null
  const previewing = computed(() => mode.value === 'preview')

  watch(mode, (value) => {
    state('pointer', value === 'pointer')
    state('preview', value === 'preview')
  })

  /*
    The preview part is a picture of the item, not part of the menu: hidden from assistive
    technology, and hidden from view until a long press shows it.
  */
  const previewWrites = new Map<HTMLElement, { hidden: boolean; ariaHidden: boolean }>()
  watch(
    previewPart,
    (preview) => {
      if (!preview || previewWrites.has(preview)) return
      previewWrites.set(preview, { hidden: !preview.hidden, ariaHidden: !preview.hasAttribute('aria-hidden') })
      preview.setAttribute('aria-hidden', 'true')
      if (!previewing.value) preview.hidden = true
    },
    { immediate: true },
  )
  onScopeDispose(() => {
    for (const [preview, wrote] of previewWrites) {
      preview.replaceChildren()
      if (wrote.ariaHidden) preview.removeAttribute('aria-hidden')
      if (wrote.hidden) preview.hidden = false
    }
    previewWrites.clear()
  })


  const anchorKey = `anchor-${useId()}`
  /** A named `position-anchor` resolves only in document scope: a document rule keyed by `:state(anchor-…)`. */
  function namedAnchor(name: string | null) {
    setDocumentRule(host, anchorKey, name ? `position-anchor: ${name};` : null)
    state(anchorKey, name !== null)
  }
  onScopeDispose(() => setDocumentRule(host, anchorKey, null))

  /** The menu's own direction, for the placements the element computes (at the point, next to the preview). */
  const rtl = shallowRef(false)
  function checkDirection() {
    rtl.value = getComputedStyle(host).direction === 'rtl'
  }
  checkDirection()

  function writeAnchorStyle(property: string, value: string | null) {
    if (property === 'position-anchor') {
      const anchorName = value?.startsWith('--') ? value : null
      namedAnchor(anchorName)
      hostStyle(property, anchorName ? null : value)
      return
    }
    if (property.startsWith('--')) {
      // The origin and the room belong to the placement at the point, or next to the preview.
      anchorVars.set(property, value)
      if (mode.value === 'anchored') setVar(property as `--${string}`, value)
    } else hostStyle(property, value)
  }

  /** The variables the anchoring last wrote, put back when the menu is anchored again. */
  const anchorVars = new Map<string, string | null>()
  watch(mode, (value) => {
    if (value !== 'anchored') return
    for (const [name, variable] of anchorVars) setVar(name as `--${string}`, variable)
  })

  const placement = useAnchor(host, anchor, {
    placement: 'block-end span-inline-end',
    offset: '4px',
    // In a subtree whose direction differs from the page's, the placement mirrors (or becomes physical insets).
    direction: 'auto',
    active: () => presence.present.value && mode.value === 'anchored',
    implicit: () => implicit.value && !leaving.value,
    setStyle: writeAnchorStyle,
  })

  /** The side and alignment at the point or next to the preview, measured here. */
  const ownSide = shallowRef<AnchorSide | null>(null)
  const ownAlign = shallowRef<AnchorAlign | null>(null)

  watch(
    () =>
      mode.value === 'anchored'
        ? ([placement.side.value, placement.align.value] as const)
        : ([ownSide.value, ownAlign.value] as const),
    ([side, align]) => {
      for (const name of SIDES) state(`side-${name}`, name === side)
      for (const name of ALIGNS) state(`align-${name}`, name === align)
    },
    { immediate: true },
  )

  // No anchor at all (shown by a script without a source): centered.
  const unanchored = computed(() => presence.present.value && anchoring && mode.value === 'anchored' && !anchor.value)
  watch(unanchored, (centered) => {
    hostStyle('inset', centered ? '0' : null)
    hostStyle('margin', centered ? 'auto' : null)
  })

  const px = (value: number) => `${Math.round(value * 100) / 100}px`
  const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)
  const viewport = () => ({ width: document.documentElement.clientWidth, height: document.documentElement.clientHeight })

  /**
   * The safe-area insets (the notch, the Dynamic Island, the home indicator) where the page extends
   * under them (`viewport-fit=cover`). The mechanics resolve env() into custom properties on the host.
   */
  function safeInsets() {
    const style = getComputedStyle(host)
    const read = (side: string) => parseFloat(style.getPropertyValue(`--safe-inset-${side}`)) || 0
    return { top: read('top'), right: read('right'), bottom: read('bottom'), left: read('left') }
  }

  /** Puts the menu's corner on the point. `--pointer-x` stays physical; right to left, the menu grows to its left. */
  function placeAtPoint(x: number, y: number) {
    point = { x, y }
    setVar('--pointer-x', px(x))
    setVar('--pointer-y', px(y))
    // The room on the larger side, inside the safe area: the menu scrolls inside it rather than
    // leave the viewport.
    const safe = safeInsets()
    setVar('--available-height', px(Math.max(viewport().height - safe.bottom - y, y - safe.top)))
    ownSide.value = null
    ownAlign.value = null
    scheduleLayout()
  }

  let layoutFrame = 0
  /** Lays out the placements the element computes itself, after layout and before the next paint. */
  function scheduleLayout() {
    cancelAnimationFrame(layoutFrame)
    layoutFrame = requestAnimationFrame(() => {
      layoutFrame = 0
      if (!presence.present.value || !host.isConnected || state('ending')) return
      if (mode.value === 'pointer') measurePointer()
      else if (mode.value === 'preview') layoutPreview()
    })
  }
  onScopeDispose(() => cancelAnimationFrame(layoutFrame))

  /**
   * Which way the menu went from the point (the fallbacks may have flipped it), and where it grows
   * from. Without position-try, the flips happen here instead.
   */
  function measurePointer() {
    let box = host.getBoundingClientRect()
    if (!box.width && !box.height) return
    const { x, y } = point
    if (!tries) {
      const { width, height } = viewport()
      const left = rtl.value ? (x - box.width >= 0 ? x - box.width : x) : x + box.width <= width ? x : x - box.width
      const top = y + box.height <= height ? y : y - box.height
      setVar('--pointer-x', px(clamp(rtl.value ? left + box.width : left, 0, width)))
      setVar('--pointer-y', px(clamp(top, 0, Math.max(0, height - box.height))))
      box = host.getBoundingClientRect()
    }
    ownSide.value = box.top >= y - 1 ? 'bottom' : 'top'
    ownAlign.value = (rtl.value ? box.right <= x + 1 : box.left >= x - 1) ? 'start' : 'end'
    // Rects include the entrance scale, so the origin snaps to the corner nearest the point.
    const snapX = x - box.left < box.width / 2 ? 'left' : 'right'
    const snapY = y - box.top < box.height / 2 ? 'top' : 'bottom'
    setVar('--transform-origin', `${snapX} ${snapY}`)
  }

  // A menu the element placed whose content changes size is laid out again.
  const resizeObserver = new ResizeObserver(() => {
    if (mode.value !== 'anchored' && presence.present.value) scheduleLayout()
  })
  resizeObserver.observe(host)
  onScopeDispose(() => resizeObserver.disconnect())

  /* ------------------------------------------------------------------ the preview */

  /** Space kept free at the viewport edges, and between the preview and the menu. */
  const EDGE = 12
  const GAP = 12
  /** The smallest the preview shrinks to, to leave the menu room. */
  const MIN_FIT = 0.5
  /** Where the pressed item was when the menu opened, in viewport pixels. */
  let pressed: DOMRect | null = null

  /** Copies the target into the preview part and fixes it over the target. */
  function showPreview(target: Element) {
    const preview = previewPart.value
    if (!preview) return false
    const rect = target.getBoundingClientRect()
    if (!rect.width || !rect.height) return false
    // The layout box, not the transformed rect: a press hint that scales the item (`:active`) must
    // not make the copy narrower than the item, or its text would wrap differently.
    const width = target instanceof HTMLElement ? target.offsetWidth : rect.width
    const height = target instanceof HTMLElement ? target.offsetHeight : rect.height
    const box = new DOMRect(rect.left + (rect.width - width) / 2, rect.top + (rect.height - height) / 2, width, height)
    pressed = box
    setVar('--preview-top', px(box.top))
    setVar('--preview-left', px(box.left))
    setVar('--preview-width', px(box.width))
    setVar('--preview-height', px(box.height))
    // The item's own corners, so the preview starts and ends with them.
    setVar('--preview-radius', getComputedStyle(target).borderTopLeftRadius.split(' ')[0] || '0px')
    setVar('--preview-x', '0px')
    setVar('--preview-y', '0px')
    setVar('--preview-fit', '1')
    // A first guess, corrected before the first paint: the menu under the item.
    setVar('--pointer-x', px(rtl.value ? box.right : box.left))
    setVar('--pointer-y', px(box.bottom + GAP))
    preview.replaceChildren(copyOf(target))
    preview.hidden = false
    ownSide.value = null
    ownAlign.value = null
    scheduleLayout()
    return true
  }

  /**
   * The preview and the menu together, as iOS lays them out: the menu under the lifted item, or
   * above it when there is no room below; when there is room on neither side, the preview moves
   * (and, for a tall item, shrinks) so both fit. The preview's move and fit are variables its
   * `translate` and the skin's `scale` read, so it lifts from the item and settles back into it.
   */
  function layoutPreview() {
    if (!pressed) return
    const view = viewport()
    const safe = safeInsets()
    // The layout works in the safe area (the viewport less the insets, with EDGE kept inside it),
    // measured from its top-left corner; positions go back to viewport pixels when written.
    const width = view.width - safe.left - safe.right
    const height = view.height - safe.top - safe.bottom
    const item = new DOMRect(pressed.left - safe.left, pressed.top - safe.top, pressed.width, pressed.height)
    const box = host.getBoundingClientRect()
    const style = getComputedStyle(host)
    const borders = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth)
    // The menu's natural height, not the height the last layout limited it to.
    const menuHeight = Math.max(box.height, host.scrollHeight + borders)
    const room = height - 2 * EDGE
    // A menu taller than most of the screen scrolls; the preview keeps at least the rest.
    const menuShown = Math.min(menuHeight, Math.max(room * 0.6, room - item.height - GAP))
    // A full-width row keeps a margin at the screen edges, as the lifted preview does on iOS.
    const fit = clamp(Math.min((room - GAP - menuShown) / item.height, (width - 2 * EDGE) / item.width), MIN_FIT, 1)
    const previewHeight = item.height * fit
    const previewWidth = item.width * fit
    // Scaled about its center: where the scaled preview's edges are before it moves.
    const baseTop = item.top + (item.height - previewHeight) / 2
    const baseLeft = item.left + (item.width - previewWidth) / 2
    let top = baseTop
    let below = true
    if (top + previewHeight + GAP + menuShown > height - EDGE) {
      if (top - GAP - menuShown >= EDGE) below = false
      else {
        // Room on neither side: the menu goes where there is more, and the preview moves over.
        below = height - (top + previewHeight) >= top
        top = below ? height - EDGE - menuShown - GAP - previewHeight : EDGE + menuShown + GAP
      }
    }
    top = clamp(top, EDGE, Math.max(EDGE, height - EDGE - previewHeight))
    const left = previewWidth <= width - 2 * EDGE ? clamp(baseLeft, EDGE, width - EDGE - previewWidth) : baseLeft
    setVar('--preview-x', px(left - baseLeft))
    setVar('--preview-y', px(top - baseTop))
    setVar('--preview-fit', String(Math.round(fit * 1000) / 1000))
    // The menu lines up with the preview's edge on the side it leans to (a sent message's menu
    // hangs from its right edge), inside the viewport.
    const menuWidth = box.width
    const leansRight = left + previewWidth / 2 > width / 2
    const menuLeft = clamp(leansRight ? left + previewWidth - menuWidth : left, EDGE, Math.max(EDGE, width - EDGE - menuWidth))
    const menuTop = below ? top + previewHeight + GAP : top - GAP - menuShown
    // `--pointer-x` is the menu's left edge, or its right edge right to left.
    setVar('--pointer-x', px(safe.left + (rtl.value ? menuLeft + menuWidth : menuLeft)))
    setVar('--pointer-y', px(safe.top + Math.max(EDGE, menuTop)))
    setVar('--available-height', px(menuShown))
    ownSide.value = below ? 'bottom' : 'top'
    ownAlign.value = leansRight === rtl.value ? 'start' : 'end'
    // The menu grows out of the preview.
    const originX = clamp(left + previewWidth / 2 - menuLeft, 0, menuWidth)
    setVar('--transform-origin', `${px(originX)} ${below ? 'top' : 'bottom'}`)
  }

  function hidePreview() {
    pressed = null
    const preview = previewPart.value
    if (!preview) return
    preview.replaceChildren()
    preview.hidden = true
    for (const name of ['--preview-top', '--preview-left', '--preview-width', '--preview-height', '--preview-x', '--preview-y', '--preview-fit', '--preview-radius'] as const) {
      setVar(name, null)
    }
  }
  onScopeDispose(hidePreview)

  /* ------------------------------------------------------------------ opening */

  /** The menu is named after its target, unless the author named it. Element reflection, so no ids. */
  const reflectsLabels = 'ariaLabelledByElements' in internals
  watch(
    () => props.target,
    (target) => {
      if (!reflectsLabels) return
      const labelled = host.hasAttribute('aria-label') || host.hasAttribute('aria-labelledby')
      ;(internals as ElementInternals & { ariaLabelledByElements: Element[] | null }).ariaLabelledByElements =
        !labelled && target instanceof Element ? [target] : null
    },
    { immediate: true },
  )

  /** Sets up an open from its request: the placement, the preview, the target and where focus goes. */
  function setUp(request: OpenRequest | null, source: Element | null) {
    checkDirection()
    heldPointer = null
    heldButton = null
    const active = document.activeElement
    if (!request) {
      // Opened by a script or an invoker: anchored to its source, like a dropdown menu.
      mode.value = 'anchored'
      anchor.value = source
      implicit.value = source !== null
      restoreTarget = source ?? (active !== document.body ? active : null)
      return modality() === 'keyboard' ? 'first' : 'menu'
    }
    props.target = request.target
    point = { x: request.x, y: request.y }
    if (request.mode === 'pointer') heldButton = request.button
    if (request.mode === 'keyboard') {
      mode.value = 'anchored'
      anchor.value = request.anchor ?? request.region
      implicit.value = true
      restoreTarget = request.anchor
      return 'first'
    }
    restoreTarget = active && active !== document.body && !host.contains(active) ? active : null
    if (request.mode === 'touch') {
      heldPointer = request.pointerId
      if (request.target && showPreview(request.target)) {
        mode.value = 'preview'
        anchor.value = null
        implicit.value = false
        return 'menu'
      }
      // No preview part: the menu opens next to the pressed item, or at the finger.
      if (request.target) {
        mode.value = 'anchored'
        anchor.value = request.target
        implicit.value = true
        return 'menu'
      }
    }
    mode.value = 'pointer'
    anchor.value = null
    implicit.value = false
    placeAtPoint(request.x, request.y)
    return 'menu'
  }

  /** A request while the menu is already open (a second right-click on the region): it moves. */
  handlers.set(host, (request) => {
    requests.delete(host)
    const wasPreview = mode.value === 'preview'
    if (wasPreview) hidePreview()
    const intent = setUp(request, null)
    // The popover keeps the source it was shown with: another anchor needs a name.
    if (mode.value === 'anchored') {
      implicit.value = false
      placement.update()
    }
    state('instant', true)
    applyIntent(host, intent)
  })
  onScopeDispose(() => handlers.delete(host))

  on('beforetoggle', (event) => {
    const toggle = event as ToggleEvent & { readonly source?: Element | null }
    // Replayed after a lazy load, the event has finished dispatching and the change has landed:
    // the open state was set up from the page when the behavior mounted.
    if (event.eventPhase === Event.NONE) {
      confirm()
      return
    }
    menu.refreshItems()
    if (toggle.newState === 'open') {
      const request = requests.get(host) ?? null
      requests.delete(host)
      openers.set(host, null)
      leaving.value = false
      const intent = setUp(request, toggle.source ?? null)
      pendingIntent = intent
      // Keyboard-initiated opens skip the CSS entrance.
      state('instant', intent === 'first')
      // The browser resolves the popover's style while showing it, before a watcher could set
      // `starting`: presence sets it now, so the first style is the entrance's.
      if (intent !== 'first') presence.prepare()
      isOpen.value = true
    } else if (host.matches(':popover-open')) {
      const active = document.activeElement
      returnFocus = !!active && (active === host || inOwnTree(active))
      menu.stopHover()
      heldPointer = null
      heldButton = null
      state('instant', modality() === 'keyboard')
      // Leaving: stay rendered, in place, while the exit animations run.
      if (presence.present.value) {
        leaving.value = true
        state('ending', true)
      }
      isOpen.value = false
    }
    requestAnimationFrame(confirm)
  })
  on('toggle', confirm)

  /*
    Removed while open: the popover hides without any event and the behavior unmounts. What a close
    does happens here instead: `target` and the name taken from it are cleared, and focus that was in
    the menu goes back to where it was rather than fall to the page.
  */
  /** Whether focus is on the menu or one of its items, for the unmount below. */
  let focused = false
  on('focusin', () => (focused = true))
  on('focusout', (event) => {
    const next = (event as FocusEvent).relatedTarget
    // Focus leaving the window (or the focused item being removed) says nothing about where it goes.
    if (next instanceof Node && !host.contains(next)) focused = false
  })

  onScopeDispose(() => {
    const wasOpen = confirmed || isOpen.value
    if (props.target !== null) props.target = null
    if (reflectsLabels && !host.hasAttribute('aria-label') && !host.hasAttribute('aria-labelledby')) {
      ;(internals as ElementInternals & { ariaLabelledByElements: Element[] | null }).ariaLabelledByElements = null
    }
    const active = document.activeElement
    const dropped = !active || active === document.body || active === document.documentElement
    if (wasOpen && focused && dropped && restoreTarget instanceof HTMLElement && restoreTarget.isConnected) {
      restoreTarget.focus({ preventScroll: true })
    }
  })

  watch(
    () => presence.present.value,
    (present) => {
      if (present) return
      leaving.value = false
      hidePreview()
      mode.value = 'anchored'
      anchor.value = null
    },
    { flush: 'post' },
  )

  // Opened before the behavior mounted (the first right-click on the page: the behavior mounts on
  // the first open, within the same task when its chunk was fetched on idle). It is still invisible,
  // so it is placed now. A fresh request from the region still gets its entrance; an open from
  // anywhere else stays instant until its next toggle.
  if (isOpen.value) {
    const request = requests.get(host) ?? null
    requests.delete(host)
    openers.set(host, null)
    const intent = setUp(request, null)
    const animate = request !== null && request.mode !== 'keyboard'
    state('instant', !animate)
    // Transitions toward the open style may have started while the browser showed the popover:
    // presence jumps them to the entrance's first frame, then runs it from there.
    if (animate) presence.enter()
    if (!host.contains(document.activeElement)) applyIntent(host, intent)
  }

  /*
    At the pointer and next to the preview, the menu stands for a moment in the page, not for a
    place in it: scrolling the page or resizing the window closes it, as native context menus do.
    Scrolling inside the menu doesn't.
  */
  watch(
    () => isOpen.value && mode.value !== 'anchored',
    (detached, _, onCleanup) => {
      if (!detached) return
      const listeners = new AbortController()
      const close = (event: Event) => {
        const target = event.target
        if (target instanceof Node && (host.contains(target) || inOwnTree(target))) return
        closeAll()
      }
      // Listening starts after the open settled: focusing the menu can't count as a page scroll.
      const frame = requestAnimationFrame(() => {
        window.addEventListener('scroll', close, { capture: true, passive: true, signal: listeners.signal })
        window.addEventListener('resize', close, { passive: true, signal: listeners.signal })
      })
      onCleanup(() => {
        cancelAnimationFrame(frame)
        listeners.abort()
      })
    },
  )

  /*
    With the preview, the page is dimmed and a press outside only dismisses: the click it would
    have caused on the page (opening another photo, following a link) is swallowed.
  */
  watch(
    () => isOpen.value && mode.value === 'preview',
    (active, _, onCleanup) => {
      if (!active) return
      const listeners = new AbortController()
      let armed = 0
      /** Only a press made while this preview is up dismisses it; a later press (a new right-click) is a press. */
      let showing = true
      window.addEventListener(
        'pointerdown',
        (event) => {
          if (!showing) return
          const target = event.composedPath()[0]
          if (target instanceof Node && (host.contains(target) || inOwnTree(target))) return
          armed = event.timeStamp
        },
        { capture: true, signal: listeners.signal },
      )
      window.addEventListener(
        'click',
        (event) => {
          if (!armed || event.timeStamp - armed > 1500) return
          armed = 0
          event.preventDefault()
          event.stopImmediatePropagation()
        },
        { capture: true, signal: listeners.signal },
      )
      // The swallow outlives the close by a moment: the dismissing click comes after it.
      onCleanup(() => {
        showing = false
        window.setTimeout(() => listeners.abort(), 800)
      })
    },
  )

  // A press on the preview closes the menu, as a press on the dimmed page does.
  on('click', (raw) => {
    const preview = previewPart.value
    if (!preview || !isOpen.value || !raw.composedPath().includes(preview)) return
    raw.preventDefault()
    closeAll()
  })

  /* ------------------------------------------------------------------ press, drag, release */

  /** The reachable, enabled item of this menu at a viewport point. */
  function itemAt(x: number, y: number) {
    const under = document.elementFromPoint(x, y)
    if (!(under instanceof Element)) return null
    const item = menu.items.value.find((node) => node === under || node.contains(under)) ?? null
    return item && !item.matches(':disabled') && !item.hidden && item.checkVisibility?.() !== false ? item : null
  }

  /**
   * A long press opens the menu with the finger still down: sliding onto an item highlights it and
   * lifting there picks it, as on iOS. Touch events keep going to the pressed element (implicit
   * pointer capture), so the moves are read on the window; the page must not scroll meanwhile.
   * The same goes for a held right button on macOS, where the menu opens on the press.
   */
  watch(
    () => isOpen.value,
    (open, _, onCleanup) => {
      if (!open) return
      const listeners = new AbortController()
      const { signal } = listeners
      const start = { ...point }
      let travelled = false
      const moved = (event: PointerEvent) => {
        if (!travelled) travelled = Math.hypot(event.clientX - start.x, event.clientY - start.y) > RELEASE_DISTANCE
        return travelled
      }
      // A held right button: the menu holds the pointer so its release can't dismiss it, and lets
      // go once it moves, so hover highlights and a release outside the menu closes it, as on macOS.
      window.addEventListener(
        'pointermove',
        (event) => {
          if (event.pointerType !== 'mouse' || !host.hasPointerCapture?.(event.pointerId) || !moved(event)) return
          host.releasePointerCapture(event.pointerId)
        },
        { capture: true, passive: true, signal },
      )
      // The finger that long-pressed: follow it until it lifts.
      window.addEventListener(
        'pointermove',
        (event) => {
          if (heldPointer === null || event.pointerId !== heldPointer || !pressing(event.pointerId)) return
          if (!moved(event)) return
          const item = itemAt(event.clientX, event.clientY)
          if (item) {
            if (document.activeElement !== item) item.focus({ preventScroll: true })
          } else if (menu.ownItem(document.activeElement)) host.focus({ preventScroll: true })
        },
        { capture: true, passive: true, signal },
      )
      window.addEventListener(
        'touchmove',
        (event) => {
          if (heldPointer !== null && event.cancelable) event.preventDefault()
        },
        { capture: true, passive: false, signal },
      )
      window.addEventListener(
        'pointerup',
        (event) => {
          const touch = heldPointer !== null && event.pointerId === heldPointer
          // The release of the button that opened the menu: a right-press, or a Ctrl+click on macOS.
          const button = event.pointerType === 'mouse' && heldButton !== null && event.button === heldButton && mode.value === 'pointer'
          if (touch) heldPointer = null
          if (button) heldButton = null
          if (!(touch || button) || !moved(event)) return
          const item = itemAt(event.clientX, event.clientY)
          if (!item || item.getAttribute('aria-disabled') === 'true') return
          // After the click of the release has been swallowed by the triggers.
          window.setTimeout(() => {
            if (isOpen.value && item.isConnected) item.click()
          })
        },
        { capture: true, signal },
      )
      window.addEventListener(
        'pointercancel',
        (event) => {
          if (event.pointerId === heldPointer) heldPointer = null
        },
        { capture: true, signal },
      )
      onCleanup(() => listeners.abort())
    },
    // The first open mounts the behavior with isOpen already true: the gesture is followed from it.
    { immediate: true },
  )
}
