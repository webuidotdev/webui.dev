/**
 * Menus: the model every menu element on the page shares, and the behavior of one menu.
 *
 * The model (plain functions over the DOM, nothing runs on import, so schemas that import it still
 * load in Node): which elements are items, which item opens which submenu, who opened a menu, and
 * how menus chain into one tree (a root menu and the submenus opened from its items). One shared
 * `menus` set means a menu of one element opened from an item of another (a dropdown menu inside a
 * context menu) nests as a real submenu.
 *
 * The behavior (`useMenu`, inside a component): items and the ARIA they need, the APG menu keyboard
 * map, typeahead, activation with the cancelable `select` event, hover intent with a safe area
 * towards an open submenu, focus recovery, and closing the tree when focus leaves it.
 */
import { onScopeDispose, shallowRef, toValue, watch, type MaybeRefOrGetter } from '../reactivity'
import { useId } from '../context'
import type { ElementContext } from '../types'
import { kindOf } from './invokers'
import { lastPointer, modality, trackModality } from './modality'
import { setOpeningSource } from './popover-host'
import { useRovingFocus } from './roving-focus'
import { useTypeahead } from './typeahead'
import { intents, isMenu, menus, openers, type MenuIntent } from './menu-registry'

/* ================================================================== model */

/** Items: native buttons and any element with a menu item role. */
export const MENU_ITEM = 'button, [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]'

export { intents, isMenu, menus, openers, type MenuIntent } from './menu-registry'

/** The menu an element belongs to: its closest menu ancestor (or itself). */
export function ownerMenu(node: Node | null | undefined): HTMLElement | null {
  for (let current = node instanceof Element ? node : (node?.parentElement ?? null); current; current = current.parentElement) {
    if (isMenu(current)) return current
  }
  return null
}

/** The items of one menu: its item children and the item children of its groups. Nested menus own theirs. */
export function itemsOf(menu: Element): HTMLElement[] {
  const items: HTMLElement[] = []
  for (const child of menu.children) {
    if (!(child instanceof HTMLElement) || menus.has(child)) continue
    if (child.matches(MENU_ITEM)) items.push(child)
    else if (child.getAttribute('role') === 'group') {
      for (const inner of child.children) if (inner instanceof HTMLElement && inner.matches(MENU_ITEM)) items.push(inner)
    }
  }
  return items
}

export type MenuItemKind = 'item' | 'checkbox' | 'radio'

export function kindOfItem(item: Element): MenuItemKind {
  const role = item.getAttribute('role')
  return role === 'menuitemcheckbox' ? 'checkbox' : role === 'menuitemradio' ? 'radio' : 'item'
}

/** Disabled items stay focusable (`aria-disabled`); natively disabled buttons are skipped. */
export const isItemDisabled = (item: Element) => item.getAttribute('aria-disabled') === 'true' || item.matches(':disabled')

/** Whether focus and arrow keys can reach the item right now. */
export const isItemReachable = (item: HTMLElement) => !item.matches(':disabled') && !item.hidden && item.checkVisibility?.() !== false

/** The item's label for typeahead: its accessible label, or its text without shortcuts and hidden text. */
export function labelOfItem(item: Element) {
  const label = item.getAttribute('aria-label')
  if (label) return label
  let text = ''
  const walker = item.ownerDocument.createTreeWalker(item, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!skipped(node.parentElement, item)) text += (node as Text).data
  }
  return text.replace(/\s+/g, ' ').trim()
}

/** Whether text inside `node` (up to the item) is a shortcut or hidden, so typeahead leaves it out. */
function skipped(node: Element | null, item: Element) {
  for (let current = node; current && current !== item; current = current.parentElement) {
    if (current.localName === 'kbd' || current.getAttribute('aria-hidden') === 'true') return true
  }
  return false
}

interface Invoker extends Element {
  commandForElement?: Element | null
  popoverTargetElement?: Element | null
}

/** The submenu an item opens (`commandfor` with toggle-popover or show-popover, or `popovertarget`), if any. */
export function submenuOf(item: Element): HTMLElement | null {
  const invoker = item as Invoker
  let target: Element | null | undefined = invoker.commandForElement ?? invoker.popoverTargetElement
  if (target === undefined || target === null) {
    const id = item.getAttribute('commandfor') ?? item.getAttribute('popovertarget')
    const root = item.getRootNode() as Document | ShadowRoot
    target = id && 'getElementById' in root ? root.getElementById(id) : null
  }
  return isMenu(target) && kindOf(item, target) === 'toggle' ? target : null
}

/** The menu that opened this one, or `null` for a root menu. */
export const parentMenu = (menu: Element) => ownerMenu(openers.get(menu))

/** The root of the menu tree: the menu opened from outside any menu. */
export function rootOf(menu: Element): Element {
  let current = menu
  for (let parent = parentMenu(current), guard = 0; parent && guard < 32; parent = parentMenu(current), guard++) current = parent
  return current
}

/** Whether `node` sits in the same open menu tree as `menu`. */
export function inTree(menu: Element, node: Node | null | undefined) {
  const owner = ownerMenu(node)
  return owner !== null && rootOf(owner) === rootOf(menu)
}

/** Focuses an item without scrolling the page, keeping it in view inside a scrolling menu. */
export function focusItem(item: HTMLElement) {
  if (item.ownerDocument.activeElement !== item) item.focus({ preventScroll: true })
  item.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
}

/** Moves focus into an open menu as the intent says. */
export function applyIntent(menu: HTMLElement, intent: MenuIntent) {
  if (intent === 'none') return
  if (intent === 'menu') {
    menu.focus({ preventScroll: true })
    return
  }
  const items = itemsOf(menu).filter(isItemReachable)
  const item = intent === 'first' ? items[0] : items.at(-1)
  if (item) focusItem(item)
  else menu.focus({ preventScroll: true })
}

/**
 * Opens a menu from `source` and moves focus as `intent` says. The opener is recorded before the
 * menu shows, so a submenu whose behavior hasn't loaded yet still belongs to its parent's tree.
 */
export function openMenu(menu: HTMLElement, source: Element, intent: MenuIntent) {
  intents.set(menu, intent)
  openers.set(menu, source)
  setOpeningSource(menu, source)
  try {
    // explicit: showPopover() types its source as an HTMLElement; any element anchors
    menu.showPopover({ source: source as HTMLElement })
  } catch {
    // Not a popover right now (disconnected, or inside a closed dialog).
    intents.delete(menu)
    setOpeningSource(menu, null)
    return
  }
  if (!menu.matches(':popover-open')) return
  intents.delete(menu)
  applyIntent(menu, intent)
}

/** Hides a menu, if it is open. */
export function closeMenu(menu: Element) {
  try {
    if (menu.matches(':popover-open')) (menu as HTMLElement).hidePopover()
  } catch {
    // Already being hidden.
  }
}

export interface MenuPoint {
  x: number
  y: number
}

/**
 * The safe area between the point where the pointer left a submenu's item and the submenu: a
 * polygon from that point (bled a little behind it) to the submenu's near and far corners. While
 * the pointer stays inside it, the parent menu ignores the items it crosses, so a diagonal path
 * towards the submenu doesn't close it.
 */
export function safeArea(from: MenuPoint, rect: DOMRect): MenuPoint[] {
  const right = rect.left >= from.x - 1
  const near = right ? rect.left : rect.right
  const far = right ? rect.right : rect.left
  const bleed = right ? -4 : 4
  return [
    { x: from.x + bleed, y: from.y - 4 },
    { x: near, y: rect.top },
    { x: far, y: rect.top },
    { x: far, y: rect.bottom },
    { x: near, y: rect.bottom },
    { x: from.x + bleed, y: from.y + 4 },
  ]
}

/** Ray casting: whether the point is inside the polygon. */
export function inPolygon(point: MenuPoint, polygon: readonly MenuPoint[]) {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]!
    const b = polygon[j]!
    if (a.y > point.y !== b.y > point.y && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

/* ================================================================== behavior */

/** What `useMenu` needs from the element context. */
export type MenuContext = Pick<ElementContext, 'host' | 'on' | 'dispatch' | 'warn' | 'state'>

export interface MenuOptions {
  /** Whether the menu is open (the host's optimistic open state). */
  isOpen: MaybeRefOrGetter<boolean>
  /** Whether it was opened from an item of another menu: the back arrow closes it then. */
  submenu?: MaybeRefOrGetter<boolean | undefined>
  /** What opened it, for focus after the back arrow closes a submenu. */
  opener?: MaybeRefOrGetter<Element | null | undefined>
  /** Extra fields of the `select` event's detail (a context menu's `target`). */
  detail?: () => Record<string, unknown>
  /** Tab closes the whole tree first, so focus returns and Tab moves on from there. Default `false`. */
  closeOnTab?: boolean
  /** Keys that do nothing inside the menu, but are consumed (Shift+F10 in a context menu). */
  swallowKey?: (event: KeyboardEvent) => boolean
  /** Focus leaving towards these doesn't close the tree (the menu's own button, whose command follows). */
  keepsOpen?: (next: Element) => boolean
  /** Extra attributes whose changes re-read the items. */
  observe?: readonly string[]
  /** Mutations that don't change the items (a preview the element fills). */
  ignoreMutations?: (records: readonly MutationRecord[]) => boolean
  /** Runs after the items were read again. */
  onRefresh?: () => void
  /**
   * Which pointer moves after an open are taken as the pointer merely resting (WebKit sends one
   * when a menu appears under a still mouse): `'point'` (default) ignores moves at the point where
   * the pointer was when the menu opened, and the first move when that point isn't known;
   * `'first-move'` always ignores the first move, which only records where the pointer rests.
   */
  resting?: 'point' | 'first-move'
}

/** Hover intent: how long the pointer rests on an item before its submenu opens. */
const HOVER_DELAY = 100
/** How long the pointer may rest inside the safe area before the item under it takes over. */
const GRACE_DELAY = 300
const ITEM_ATTRIBUTES = ['role', 'aria-checked', 'tabindex', 'aria-haspopup', 'aria-expanded']

/**
 * The behavior of one menu (APG menu and menu button), shared by the menu elements. The host is
 * the menu surface; `role` comes from the schema. Returns the items and the helpers the element
 * builds its opening and placement on.
 */
export function useMenu(context: MenuContext, options: MenuOptions) {
  const { host, on, dispatch, warn, state } = context
  trackModality()
  const isOpen = () => toValue(options.isOpen)

  /* ------------------------------------------------------------ items */

  const items = shallowRef<HTMLElement[]>([])
  const ownItem = (node: unknown): node is HTMLElement => node instanceof HTMLElement && items.value.includes(node)

  /*
    What this menu added to its items, taken back on unmount: roles, the default aria-checked, the
    roving tabindex, and aria-haspopup with aria-expanded on items that open a submenu.
  */
  const seen = new WeakSet<HTMLElement>()
  const added = new Map<HTMLElement, Set<string>>()
  const marked = new Set<HTMLElement>()
  const track = (item: HTMLElement) => {
    if (seen.has(item)) return
    seen.add(item)
    added.set(item, new Set(ITEM_ATTRIBUTES.filter((name) => !item.hasAttribute(name))))
  }
  onScopeDispose(() => {
    for (const [item, names] of added) {
      if (names.has('role') && item.getAttribute('role') === 'menuitem') item.removeAttribute('role')
      // A checked state the person chose stays; only the filled-in default comes off.
      if (names.has('aria-checked') && item.getAttribute('aria-checked') === 'false') item.removeAttribute('aria-checked')
      if (names.has('tabindex')) item.removeAttribute('tabindex')
      if (marked.has(item)) {
        if (names.has('aria-haspopup') && item.getAttribute('aria-haspopup') === 'menu') item.removeAttribute('aria-haspopup')
        if (names.has('aria-expanded')) item.removeAttribute('aria-expanded')
      }
    }
    added.clear()
    marked.clear()
  })

  /** Group names this menu linked, and the label ids it made up for them, taken back on unmount. */
  const groupLabelId = useId()
  let groupCount = 0
  const named = new Map<HTMLElement, string>()
  const labelIds = new Set<Element>()
  /** A group without a name takes it from its first child that isn't an item, such as a heading. */
  const nameGroup = (group: HTMLElement) => {
    if (group.hasAttribute('aria-label') || group.hasAttribute('aria-labelledby')) return
    const label = [...group.children].find((child) => !child.matches('button, [role^="menuitem"], hr, [role="separator"]'))
    if (!label) {
      warn('a [role="group"] needs a name: add aria-label, or a label element as its first child.')
      return
    }
    if (!label.id) {
      label.id = `${groupLabelId}-group-${++groupCount}`
      labelIds.add(label)
    }
    group.setAttribute('aria-labelledby', label.id)
    named.set(group, label.id)
  }
  onScopeDispose(() => {
    for (const [group, id] of named) if (group.getAttribute('aria-labelledby') === id) group.removeAttribute('aria-labelledby')
    for (const label of labelIds) if (label.id.startsWith(`${groupLabelId}-group-`)) label.removeAttribute('id')
    named.clear()
    labelIds.clear()
  })

  /** Fills in what the author left out: item roles, aria-checked, group names. */
  const refreshItems = () => {
    const next = itemsOf(host)
    for (const item of next) {
      track(item)
      if (!item.hasAttribute('role')) item.setAttribute('role', 'menuitem')
      if (kindOfItem(item) !== 'item' && !item.hasAttribute('aria-checked')) item.setAttribute('aria-checked', 'false')
      // Items that open a submenu say so before the submenu has ever loaded; the submenu keeps
      // aria-expanded in sync from then on.
      if (submenuOf(item) && !item.hasAttribute('aria-haspopup')) {
        item.setAttribute('aria-haspopup', 'menu')
        if (!item.hasAttribute('aria-expanded')) item.setAttribute('aria-expanded', 'false')
        marked.add(item)
      }
    }
    for (const group of host.querySelectorAll<HTMLElement>(':scope > [role="group"]')) nameGroup(group)
    const current = items.value
    if (next.length !== current.length || next.some((node, index) => node !== current[index])) items.value = next
    options.onRefresh?.()
    recoverFocus()
  }

  /*
    The item that had focus, and where it was. A framework that re-renders the items while the menu
    is open can remove the focused one: focus would fall to the page, out of reach of the menu's
    keys. It moves to the item now in that place instead.
  */
  let focused: HTMLElement | null = null
  let focusedIndex = -1
  on('focusin', (event) => {
    const target = event.target
    if (target === host || ownItem(target)) {
      focused = target as HTMLElement
      focusedIndex = items.value.indexOf(focused)
    }
  })
  on('focusout', (event) => {
    const next = (event as FocusEvent).relatedTarget
    if (next instanceof Element && next !== host && !host.contains(next)) focused = null
  })
  function recoverFocus() {
    if (!focused || !isOpen()) return
    if (focused.isConnected && (focused === host || host.contains(focused))) return
    const active = document.activeElement
    focused = null
    if (active && active !== document.body && active !== document.documentElement) return
    const reachable = items.value.filter(isItemReachable)
    const next = items.value.slice(Math.max(0, focusedIndex)).find(isItemReachable) ?? reachable.at(-1)
    if (next) next.focus({ preventScroll: true })
    else host.focus({ preventScroll: true })
  }

  refreshItems()
  const observer = new MutationObserver((records) => {
    if (options.ignoreMutations?.(records)) return
    refreshItems()
  })
  observer.observe(host, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['role', 'hidden', 'disabled', 'commandfor', 'command', 'popovertarget', ...(options.observe ?? [])],
  })
  onScopeDispose(() => observer.disconnect())

  // The host takes focus when a pointer opens the menu, so keys work before any item is highlighted.
  const ownTabindex = !host.hasAttribute('tabindex')
  if (ownTabindex) host.tabIndex = -1
  onScopeDispose(() => {
    if (ownTabindex) host.removeAttribute('tabindex')
  })

  /* ------------------------------------------------------------ the tree */

  /**
   * Whether a node is in this menu's tree: this menu, or a submenu under it. Items' submenus count
   * at once, before their own behavior has recorded where they were opened from.
   */
  const inOwnTree = (node: Node | null | undefined) => {
    if (!node) return false
    if (host.contains(node) || inTree(host, node)) return true
    return items.value.some((item) => submenuOf(item)?.contains(node) ?? false)
  }

  /** Closes the whole tree: the root menu, which hides every submenu opened from it. */
  const closeAll = () => closeMenu(rootOf(host))

  // Focus leaving the menu tree (Tab, Shift+Tab, a click elsewhere that takes focus) closes it, as
  // the APG menu pattern asks. Tab can also send focus out of the page (WebKit skips buttons unless
  // full keyboard access is on): that closes it too, while the window merely losing focus doesn't.
  let tabbing = false
  on('keydown', (event) => {
    tabbing = (event as KeyboardEvent).key === 'Tab'
  })
  on('focusout', (event) => {
    const next = (event as FocusEvent).relatedTarget
    if (!isOpen() || next === host || (next instanceof Element && inOwnTree(next))) return
    const tab = tabbing
    tabbing = false
    if (!(next instanceof Element) && !tab) return
    if (!tab && next instanceof Element && options.keepsOpen?.(next)) return
    // Once focus has landed: a submenu that took it meanwhile keeps the tree open.
    queueMicrotask(() => {
      const active = document.activeElement
      if (active && active !== document.body && inOwnTree(active)) return
      closeAll()
    })
  })

  /* ------------------------------------------------------------ keyboard */

  // A pointer open leaves focus on the menu itself: the first arrow, Home or End picks an item.
  useRovingFocus(host, items, { orientation: 'vertical', loop: true, containerKeys: true })
  const typeahead = useTypeahead(items, labelOfItem, { skip: (item) => !isItemReachable(item) })
  const rtl = () => getComputedStyle(host).direction === 'rtl'

  /** Whether a key event belongs to this menu (and not to a submenu nested inside it). */
  const ownsEvent = (event: Event) => {
    const target = event.target
    return target === host || (target instanceof Element && ownerMenu(target) === host)
  }

  on('keydown', (raw) => {
    const event = raw as KeyboardEvent
    if (event.defaultPrevented || !ownsEvent(event) || event.isComposing) return
    if (options.swallowKey?.(event)) {
      event.preventDefault()
      return
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const target = event.target as Element
    const item = ownItem(target) ? target : null
    const forward = rtl() ? 'ArrowLeft' : 'ArrowRight'
    const back = rtl() ? 'ArrowRight' : 'ArrowLeft'

    if (event.key === forward && !event.shiftKey) {
      const menu = item ? submenuOf(item) : null
      if (!item || !menu || isItemDisabled(item)) return
      event.preventDefault()
      if (menu.matches(':popover-open')) applyIntent(menu, 'first')
      else openMenu(menu, item, 'first')
      return
    }

    if (event.key === back && !event.shiftKey) {
      if (!toValue(options.submenu)) return
      event.preventDefault()
      const opener = toValue(options.opener)
      closeMenu(host)
      if (opener instanceof HTMLElement && ownerMenu(opener)) focusItem(opener)
      return
    }

    if ((event.key === 'Enter' || event.key === ' ') && item && item.localName !== 'button') {
      // Buttons activate natively (Enter on keydown, Space on keyup); other items get a click.
      if (event.key === ' ' && typeahead.searching()) {
        // Space inside a typeahead search is part of the search.
        const match = items.value[typeahead.onKey(event)]
        if (match) focusItem(match)
        return
      }
      event.preventDefault()
      item.click()
      return
    }

    if (event.key === 'Tab') {
      typeahead.reset()
      // After a pointer open focus is on the menu itself, and Tab alone would move it onto the
      // first item. Closing first returns focus to where it was, and Tab moves on from there.
      if (options.closeOnTab) closeAll()
      return
    }

    if (event.key === 'Escape') {
      typeahead.reset()
      return
    }

    const index = typeahead.onKey(event)
    const match = index >= 0 ? items.value[index] : undefined
    if (match) focusItem(match)
  })

  /* ------------------------------------------------------------ activation */

  /** Whether the click came from the keyboard (or a script), rather than a pointer. */
  const fromKeyboard = (event: MouseEvent) => event.detail === 0 || modality() === 'keyboard'

  on('click', (raw) => {
    const event = raw as MouseEvent
    const item = event.composedPath().find(ownItem) ?? null
    // A click on an item of a nested submenu belongs to that submenu.
    if (!item || ownerMenu(item) !== host) return
    if (isItemDisabled(item)) {
      // Disabled items stay focusable but do nothing: no command, no link, no select.
      event.preventDefault()
      return
    }
    const menu = submenuOf(item)
    if (menu) {
      const keyboard = fromKeyboard(event)
      if (menu.matches(':popover-open')) {
        // Already open (hover opened it): a click keeps it open, Enter or Space moves into it.
        event.preventDefault()
        if (keyboard) applyIntent(menu, 'first')
      } else {
        intents.set(menu, keyboard ? 'first' : 'none')
        openers.set(menu, item)
      }
      return
    }
    activate(item)
  })

  // Disabled items and items whose submenu is already open must not run their command. The native
  // command runs after the click, but the invokers polyfill acts in a capture listener on the
  // document: a capture listener on the window runs before either, while the menu is open.
  // Immediate: a behavior that mounts on the first open starts with the menu open.
  watch(
    isOpen,
    (open, _, onCleanup) => {
      if (!open) return
      const guard = (event: MouseEvent) => {
        const item = event.composedPath().find(ownItem)
        if (!item || ownerMenu(item) !== host) return
        if (isItemDisabled(item) || submenuOf(item)?.matches(':popover-open')) event.preventDefault()
      }
      window.addEventListener('click', guard, { capture: true })
      onCleanup(() => window.removeEventListener('click', guard, { capture: true }))
    },
    { immediate: true },
  )

  function activate(item: HTMLElement) {
    const kind = kindOfItem(item)
    const checked = kind === 'checkbox' ? item.getAttribute('aria-checked') !== 'true' : kind === 'radio' ? true : undefined
    const value = item.getAttribute('value') ?? item.dataset.value ?? labelOfItem(item)
    const detail = { item, value, ...options.detail?.(), ...(checked === undefined ? {} : { checked }) }
    if (!dispatch('select', { detail, cancelable: true })) return
    if (kind === 'checkbox') item.setAttribute('aria-checked', String(checked))
    if (kind === 'radio') {
      const scope = item.parentElement?.getAttribute('role') === 'group' ? item.parentElement : host
      for (const radio of items.value) {
        if (kindOfItem(radio) !== 'radio') continue
        const inScope = scope === host ? radio.parentElement === host : radio.parentElement === scope
        if (inScope) radio.setAttribute('aria-checked', String(radio === item))
      }
    }
    const keep = item.closest('[data-keep-open]')
    if (keep && (keep === host || host.contains(keep))) return
    closeAll()
  }

  /* ------------------------------------------------------------ pointer */

  let hoverTimer = 0
  let graceTimer = 0
  /** The safe area towards the open submenu, while the pointer is on its way there. */
  let grace: MenuPoint[] | null = null
  /** The last pointer position over this menu, and the item under it. */
  let lastPoint: MenuPoint | null = null
  let lastItem: HTMLElement | null = null

  function stopHover() {
    clearTimeout(hoverTimer)
    clearTimeout(graceTimer)
    grace = null
    lastPoint = null
    lastItem = null
  }
  onScopeDispose(stopHover)

  /** The submenu opened from one of this menu's items, if one is open. */
  function openChild() {
    for (const item of items.value) {
      const menu = submenuOf(item)
      if (menu?.matches(':popover-open')) return { item, menu }
    }
    return null
  }

  /** The pointer rests on an item: focus it, close another item's submenu, open its own after a moment. */
  function hover(item: HTMLElement) {
    clearTimeout(hoverTimer)
    // Only keys scroll the menu: content never moves under a pointer that is standing still.
    if (document.activeElement !== item) item.focus({ preventScroll: true })
    const child = openChild()
    const menu = submenuOf(item)
    if (child && child.menu !== menu) closeMenu(child.menu)
    if (!menu || menu.matches(':popover-open') || isItemDisabled(item)) return
    hoverTimer = window.setTimeout(() => {
      if (lastItem === item && isOpen()) openMenu(menu, item, 'none')
    }, HOVER_DELAY)
  }

  /*
    A menu that appears under a resting mouse gets a pointermove from WebKit without any movement.
    Native menus highlight nothing until the pointer really moves, and a keyboard open must keep
    focus on its first item: a move at the point where the pointer rested when the menu opened is
    not a movement (`null`: not known yet, the first move records it; `undefined`: moving).
  */
  let resting: MenuPoint | null | undefined
  watch(
    isOpen,
    (open) => {
      resting = open ? (options.resting === 'first-move' ? null : lastPointer()) : undefined
    },
    { immediate: true },
  )

  on('pointermove', (raw) => {
    const event = raw as PointerEvent
    if (event.pointerType === 'touch' || !isOpen() || state('ending') || !ownsEvent(event)) return
    const point = { x: event.clientX, y: event.clientY }
    if (resting !== undefined) {
      if (resting === null || (resting.x === point.x && resting.y === point.y)) {
        resting = point
        return
      }
      resting = undefined
    }
    const item = event.composedPath().find(ownItem) ?? null
    const child = openChild()
    if (child && item !== child.item) {
      // Leaving the item of an open submenu: tolerate a path towards that submenu.
      if (!grace && lastItem === child.item && lastPoint) grace = safeArea(lastPoint, child.menu.getBoundingClientRect())
      if (grace && inPolygon(point, grace)) {
        lastPoint = point
        clearTimeout(graceTimer)
        // Resting inside the area over another item: after a moment, that item takes over.
        graceTimer = window.setTimeout(() => {
          grace = null
          const under = lastPoint && document.elementFromPoint(lastPoint.x, lastPoint.y)
          const next = under instanceof Element ? (items.value.find((node) => node === under || node.contains(under)) ?? null) : null
          lastItem = next
          if (next && isOpen()) hover(next)
        }, GRACE_DELAY)
        return
      }
    }
    grace = null
    clearTimeout(graceTimer)
    lastPoint = point
    if (item === lastItem && document.activeElement === item) return
    lastItem = item
    if (item) hover(item)
  })

  // The pointer leaves the menu: nothing stays highlighted, unless its submenu is open.
  on('pointerleave', (raw) => {
    const event = raw as PointerEvent
    if (event.pointerType === 'touch') return
    clearTimeout(hoverTimer)
    const child = openChild()
    const active = document.activeElement
    if (!child && active && ownItem(active) && isOpen()) host.focus({ preventScroll: true })
    if (!child) {
      lastItem = null
      lastPoint = null
    }
  })

  return {
    /** The menu's items, in order. */
    items,
    ownItem,
    /** Whether a node is in this menu's tree (this menu or a submenu under it). */
    inOwnTree,
    /** Closes the whole tree. */
    closeAll,
    /** Reads the items again. */
    refreshItems,
    /** Stops hover intent (a closing menu). */
    stopHover,
  }
}
