// What opens a <context-menu>: a right-click, Shift+F10 or the Menu key, and a touch long-press
// inside its region. The element class runs these from connect, before the behavior chunk has
// loaded, because a `contextmenu` event must be canceled while it is still dispatching. One set of
// document listeners serves every context menu: each event walks its composed path from the
// target outwards, so the innermost region wins and regions rendered late (or replaced by a
// framework) need no observer. The long press is the core's (createLongPress), one per document.
// Nothing here touches the DOM on import, so the schema still loads in Node for the manifest.
import { capturePress, createLongPress, internalsOf, isEditableTarget, modality, type LongPress } from '@ui/core'

/** How the menu was asked to open. */
export type OpenMode = 'pointer' | 'keyboard' | 'touch'

/** One request to open a menu, handed from the triggers to the behavior. */
export interface OpenRequest {
  mode: OpenMode
  /** The viewport point of the pointer, the touch, or the anchor's center for the keyboard. */
  x: number
  y: number
  /** The item the menu acts on, if the press or focus was on one. */
  target: Element | null
  /** What a keyboard open anchors to: the focused element, else the region. */
  anchor: Element | null
  /** The region the menu serves. */
  region: Element
  /** The finger, pen or mouse button still down when the menu opens, for press, drag and release; `null` otherwise. */
  pointerId: number | null
  /** The mouse button still down (2 for a right-press, 0 for a macOS Ctrl+click); `null` otherwise. */
  button: number | null
}

/** A request waiting for the behavior: set before the menu opens, consumed when it does. */
export const requests = new WeakMap<Element, OpenRequest>()
/** The mounted behavior of each menu, for a request that arrives while it is already open. */
export const handlers = new WeakMap<Element, (request: OpenRequest) => void>()

/** Items a menu can act on, when nothing marks one with `data-context-item`. */
const ITEM = 'li, tr, [role="row"], [role="option"], [role="gridcell"], [role="treeitem"]'
/** How long a finger or pen rests before the menu opens, and how far it may drift (Apple's and Android's values). */
export const LONG_PRESS_DELAY = 500
export const LONG_PRESS_TOLERANCE = 10

/** Connected menus, in connection order. */
const hosts = new Set<HTMLElement>()
const listening = new WeakSet<Document>()

/** The region a menu serves: the element its `for` names, else its parent element. */
export function regionOf(host: Element): Element | null {
  const id = host.getAttribute('for')
  if (id === null) return host.parentElement
  if (!id) return null
  const root = host.getRootNode() as Document | ShadowRoot
  return typeof root.getElementById === 'function' ? root.getElementById(id) : null
}

/**
 * The item under `node` that the menu acts on: the closest `[data-context-item]` inside the region.
 * A region that marks none falls back to the closest list item, row, option, grid cell or tree
 * item; once it marks some, only those count (a day label in a message list is not a target).
 */
export function targetOf(node: unknown, region: Element, host: Element): Element | null {
  const element = node instanceof Element ? node : node instanceof Node ? node.parentElement : null
  if (!element || !region.contains(element) || host.contains(element)) return null
  const marked = element.closest('[data-context-item]')
  if (marked && region.contains(marked)) return marked
  if (region.querySelector('[data-context-item]')) return null
  const item = element.closest(ITEM)
  return item && region.contains(item) && !host.contains(item) ? item : null
}

/** Starts listening for a menu's triggers. */
export function watchRegion(host: HTMLElement) {
  hosts.add(host)
  const doc = host.ownerDocument
  if (listening.has(doc)) return
  listening.add(doc)
  doc.addEventListener('contextmenu', onContextMenu)
  doc.addEventListener('keydown', onKeyDown)
  doc.addEventListener('selectstart', onSelectStart, { capture: true })
  longPresses.set(doc, createLongPress(doc, longPressOptions))
}

/** Stops listening for a menu's triggers. The document listeners stay: they cost nothing without menus. */
export function unwatchRegion(host: HTMLElement) {
  hosts.delete(host)
  if (press?.host === host) longPresses.get(host.ownerDocument)?.cancel()
}

interface Hit {
  host: HTMLElement
  region: Element
}

/**
 * The menu whose region holds the event target, the innermost first. `null` when the event
 * happened inside a menu (a right-click on a menu doesn't open another one).
 */
function hitOf(event: Event): Hit | 'menu' | null {
  if (!hosts.size) return null
  const byRegion = new Map<Element, HTMLElement>()
  for (const host of hosts) {
    if (!host.isConnected || !host.hasAttribute('popover')) continue
    const region = regionOf(host)
    if (!region || byRegion.has(region)) continue
    // A menu a modal dialog makes inert can't take focus or clicks: the native menu stays.
    if (blockedByModal(host, region)) {
      if (import.meta.env?.DEV) console.warn('[context-menu] its region is inside a modal dialog and the menu is not: put the menu inside the dialog.', host)
      continue
    }
    byRegion.set(region, host)
  }
  for (const node of event.composedPath()) {
    if (!(node instanceof Element)) continue
    if (hosts.has(node as HTMLElement)) return 'menu'
    const host = byRegion.get(node)
    if (host) return { host, region: node }
  }
  return null
}

/**
 * Whether a modal dialog makes the menu inert while its region is not: the region is inside a modal
 * dialog that doesn't hold the menu, or some modal dialog is open and none holds the menu.
 */
function blockedByModal(host: Element, region: Element) {
  const modals = [...host.ownerDocument.querySelectorAll('dialog:modal')]
  if (!modals.length) return false
  const around = modals.findLast((dialog) => dialog.contains(region))
  return around ? !around.contains(host) : !modals.some((dialog) => dialog.contains(host))
}

/** Asks the menu to open: the behavior reads the request when the popover shows (or at once if it is open). */
function open(host: HTMLElement, request: OpenRequest) {
  requests.set(host, request)
  if (host.matches(':popover-open')) {
    handlers.get(host)?.(request)
    return
  }
  try {
    // The source nests the menu inside a popover that holds the region, and gives the browser
    // an implicit anchor.
    // explicit: showPopover() types its source as an HTMLElement; any element anchors
    host.showPopover({ source: (request.anchor ?? request.target ?? request.region) as HTMLElement })
  } catch {
    // Not a popover right now (inside a closed dialog, or being hidden): nothing opens.
    requests.delete(host)
    return
  }
  // The finger or button is still down. Its release would light-dismiss the menu it just opened
  // (the press began outside any popover), so the menu captures the pointer: the release lands on it.
  if (host.matches(':popover-open')) capturePress(host, request.pointerId)
}

/** The element the event really started on, inside open shadow roots. */
const origin = (event: Event) => event.composedPath()[0] ?? event.target

/**
 * A text field inside the region keeps the browser's own menu and long press: they hold paste,
 * spelling and autofill. A region that is itself editable (an editor) keeps the context menu.
 */
function inTextField(node: EventTarget | null, region: Element) {
  if (!(node instanceof Element) || !isEditableTarget(node)) return false
  const field = node.closest('textarea, select, input, [contenteditable]:not([contenteditable="false"])') ?? node
  return field !== region && region.contains(field) && !field.contains(region)
}

/* ------------------------------------------------------------------ right-click */

function onContextMenu(event: Event) {
  const hit = hitOf(event)
  if (hit === 'menu') {
    // Inside a menu: no native menu on top of ours, and no second one.
    event.preventDefault()
    return
  }
  // An inner handler took it (a nested region, or the author's own handler).
  if (!hit || event.defaultPrevented) return
  // The browser's own menu stays one step away: Shift with a right-click (the escape Firefox
  // already reserves), and text fields inside the region.
  if (((event as MouseEvent).shiftKey && modality() !== 'keyboard') || inTextField(origin(event), hit.region)) return
  event.preventDefault()
  const { host, region } = hit
  // A touch long-press that fires the native menu (Android) opens through the long-press path.
  const longPress = longPresses.get(host.ownerDocument)
  if (press && press.host === host && longPress?.press()) {
    longPress.fire()
    return
  }
  const pointer = event as PointerEvent
  const node = origin(event)
  if (pointer.pointerType === 'touch' || pointer.pointerType === 'pen') {
    // A long press the triggers didn't see start (it began before the menu connected).
    open(host, { mode: 'touch', x: pointer.clientX, y: pointer.clientY, target: targetOf(node, region, host), anchor: null, region, pointerId: null, button: null })
    return
  }
  // The Menu key and Shift+F10 fire `contextmenu` too, in engines that don't let the keydown
  // cancel it; the keydown handler has opened the menu then, or opens it here.
  if (modality() === 'keyboard') {
    openFromKeyboard(host, region, node)
    return
  }
  const target = targetOf(node, region, host)
  // On macOS and Linux the menu opens on the press (a right-press, or a Ctrl+click on macOS): the
  // button is still down, and its release must not dismiss the menu, so the menu captures it (the
  // behavior lets go once it moves). On Windows it opens on the release: nothing is held.
  const down = pointer.buttons !== undefined && pointer.buttons !== 0
  const pointerId = down ? ('pointerId' in pointer ? pointer.pointerId : 1) : null
  const button = down ? ((pointer.buttons & 2) !== 0 ? 2 : pointer.buttons & 1 ? 0 : pointer.button) : null
  open(host, { mode: 'pointer', x: pointer.clientX, y: pointer.clientY, target, anchor: null, region, pointerId, button })
}

/* ------------------------------------------------------------------ keyboard */

function onKeyDown(event: KeyboardEvent) {
  if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return
  const menuKey = event.key === 'ContextMenu' && !event.shiftKey
  const shiftF10 = event.key === 'F10' && event.shiftKey
  if (!menuKey && !shiftF10) return
  const hit = hitOf(event)
  if (!hit || hit === 'menu' || inTextField(origin(event), hit.region)) return
  event.preventDefault()
  openFromKeyboard(hit.host, hit.region, origin(event))
}

function openFromKeyboard(host: HTMLElement, region: Element, node: EventTarget | null) {
  const focused = node instanceof Element && region.contains(node) ? node : region
  const rect = focused.getBoundingClientRect()
  open(host, {
    mode: 'keyboard',
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
    target: targetOf(focused, region, host),
    anchor: focused,
    region,
    pointerId: null,
    button: null,
  })
}

/* ------------------------------------------------------------------ long press */

/** The region and item of the long press in progress (or fired and still held). */
interface Press extends Hit {
  target: Element | null
}

let press: Press | null = null
const longPresses = new WeakMap<Document, LongPress>()

const longPressOptions = {
  delay: () => LONG_PRESS_DELAY,
  tolerance: () => LONG_PRESS_TOLERANCE,
  // Mouse users have right-click, and extra fingers mean a pinch or a scroll: the core skips both.
  filter: (event: PointerEvent) => {
    const hit = hitOf(event)
    if (!hit || hit === 'menu' || inTextField(origin(event), hit.region)) return false
    press = { ...hit, target: targetOf(origin(event), hit.region, hit.host) }
    return true
  },
  // No iOS callout and no text selection on the region while the finger rests.
  onStart: () => press && holdRegion(press.region, press.host, true),
  onLongPress: (start: PointerEvent) => {
    const current = press
    if (!current) return
    const { host, region, target } = current
    if (!host.isConnected) return longPresses.get(host.ownerDocument)?.cancel()
    open(host, { mode: 'touch', x: start.clientX, y: start.clientY, target, anchor: target, region, pointerId: start.pointerId, button: null })
  },
  onEnd: () => {
    const current = press
    press = null
    if (current) holdRegion(current.region, current.host, false)
  },
  // The click of the release would activate what was pressed, or land on the preview (which
  // closes the menu): it is swallowed, once, wherever it lands in the region or the menu. The
  // element's own click() on the item a finger slid onto is not a release.
  ignore: (node: Node, click: MouseEvent) =>
    !press || (!press.region.contains(node) && !press.host.contains(node)) || (!click.isTrusted && press.host.contains(node)),
  // The document's own contextmenu handler runs the Android long press; selection is handled below.
  preventNative: false,
  capture: true,
}

/** Whether a long press on this pointer has opened a menu and the finger is still down. */
export function pressing(pointerId: number) {
  if (!press) return false
  const longPress = longPresses.get(press.host.ownerDocument)
  return !!longPress?.fired() && longPress.press()?.pointerId === pointerId
}

function onSelectStart(event: Event) {
  if (!press) return
  const node = origin(event)
  if (node instanceof Node && press.region.contains(node)) event.preventDefault()
}

/* ------------------------------------------------------------------ region rule */

/*
  The iOS callout (links, images) can only be turned off in CSS, before the press is recognized,
  and a long press on text selects it. While a finger rests on the region, the menu carries
  :state(pressing) and a rule in a sheet the document adopts turns both off for the region. The
  rule never needs a write on the author's region: a region named by `for` has an id already, and
  a parent region is the one that holds a pressing menu without `for`. The sheet is rebuilt with
  replaceSync(): WebKit ignores in-place changes in adopted sheets (docs/contracts/element-api.md §3.9).
*/
const held = new Map<Element, string>()
const sheets = new WeakMap<Document | ShadowRoot, CSSStyleSheet>()
const PARENT_RULE = ':has(> context-menu:not([for]):state(pressing))'

function holdRegion(region: Element, host: Element, on: boolean) {
  const root = region.getRootNode()
  if (!(root instanceof Document || root instanceof ShadowRoot)) return
  const states = internalsOf(host)?.states
  try {
    if (on) states?.add('pressing')
    else states?.delete('pressing')
  } catch {
    // Custom states are missing: the rule for a parent region doesn't match, nothing else changes.
  }
  if (on) {
    if (held.has(region)) return
    held.set(region, host.hasAttribute('for') && region.id ? `#${CSS.escape(region.id)}` : PARENT_RULE)
  } else if (!held.delete(region)) return
  let sheet = sheets.get(root)
  if (!sheet) {
    sheet = new CSSStyleSheet()
    sheets.set(root, sheet)
  }
  const selectors = new Set([...held].filter(([node]) => node.getRootNode() === root).map(([, selector]) => selector))
  const rules = [...selectors].map((selector) => `${selector} { -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }`)
  // An engine without :has() or :state() drops that rule and keeps the others.
  sheet.replaceSync(`@layer ui.mechanics {\n${rules.join('\n')}\n}`)
  const owner = root instanceof Document ? root : root.ownerDocument
  if (owner === region.ownerDocument && !root.adoptedStyleSheets.includes(sheet)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet]
}
