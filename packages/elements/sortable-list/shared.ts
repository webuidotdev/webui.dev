// Module-level helpers for <sortable-list>, shared by every instance: the screen-reader strings,
// item names, DOM arrangement, the FLIP animation for moves the drag didn't animate, and the
// registry that lets the lists of one group agree on a move before it lands.
import { moveNode } from '@ui/core'

/* ================================================================ strings */

export interface Strings {
  /** A drag starts. */
  start: string
  /** The dragged item takes a new place (debounced by the drag and drop library). */
  over: string
  /** The item lands. */
  drop: string
  /** Escape put the item back. */
  cancel: string
  /** A --move command (a move button) moved the item. */
  move: string
  /** The description of every handle: how to drag with the keyboard. */
  instructions: string
  /** The name given to a handle that has none. */
  handle: string
}

export const STRINGS: Strings = {
  start: 'Picked up {item}. Position {position} of {total}.',
  over: '{item} moved to position {position} of {total}.',
  drop: '{item} dropped at position {position} of {total}.',
  cancel: 'Movement canceled. {item} returned to position {position} of {total}.',
  move: '{item} moved to position {position} of {total}.',
  instructions:
    'To pick up an item, press Space or Enter. Use the arrow keys to move it, then press Space or Enter to drop it, or Escape to cancel.',
  handle: 'Move {item}',
}

/** Lists of a group exchange items, so the messages name the list. */
export const GROUP_STRINGS: Partial<Strings> = {
  start: 'Picked up {item}. Position {position} of {total} in {list}.',
  over: '{item} moved to position {position} of {total} in {list}.',
  drop: '{item} dropped at position {position} of {total} in {list}.',
  cancel: 'Movement canceled. {item} returned to position {position} of {total} in {list}.',
  move: '{item} moved to position {position} of {total} in {list}.',
}

const KEYS = new Set(Object.keys(STRINGS))
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** The strings of one language: known keys with string values. */
function pickStrings(source: Record<string, unknown>) {
  const picked: Partial<Strings> = {}
  for (const [key, value] of Object.entries(source)) {
    if (KEYS.has(key) && typeof value === 'string') picked[key as keyof Strings] = value
  }
  return picked
}

/**
 * Parses the `announcements` attribute: either one set of strings, or sets keyed by language tag
 * (`{"de": {…}, "fr": {…}}`), picked by `lang` (exact tag, then its primary subtag). Invalid JSON
 * falls back to English and reports why.
 */
export function parseStrings(json: string, lang: string, grouped: boolean): { strings: Strings; error?: string } {
  const base = grouped ? { ...STRINGS, ...GROUP_STRINGS } : STRINGS
  const text = json.trim()
  if (!text) return { strings: base }
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { strings: base, error: 'announcements is not valid JSON' }
  }
  if (!isRecord(parsed)) return { strings: base, error: 'announcements must be a JSON object' }
  if (Object.keys(parsed).some((key) => KEYS.has(key))) return { strings: { ...base, ...pickStrings(parsed) } }
  const tags = new Map(Object.keys(parsed).map((key) => [key.toLowerCase(), key]))
  const wanted = lang.toLowerCase()
  const key = tags.get(wanted) ?? tags.get(wanted.split('-')[0] ?? '')
  const set = key === undefined ? undefined : parsed[key]
  return { strings: isRecord(set) ? { ...base, ...pickStrings(set) } : base }
}

/** Fills `{item}`, `{position}`, `{total}` and `{list}`; numbers in the language's digits. */
export function fill(template: string, values: { item: string; position?: number; total?: number; list?: string }, lang: string) {
  let format: Intl.NumberFormat | undefined
  try {
    format = new Intl.NumberFormat(lang || undefined)
  } catch {
    format = undefined
  }
  const number = (value: number | undefined) => (value === undefined ? '' : (format?.format(value) ?? String(value)))
  return template
    .replaceAll('{item}', values.item)
    .replaceAll('{position}', number(values.position))
    .replaceAll('{total}', number(values.total))
    .replaceAll('{list}', values.list ?? '')
    .replace(/\s+/g, ' ')
    .trim()
}

/* ================================================================ names */

/** Controls and decoration inside an item that are not part of its name. */
const NOT_NAME = 'button, input, select, textarea, [data-part="handle"], [aria-hidden="true"], [hidden], template, script, style'

const collapse = (text: string) => text.replace(/\s+/g, ' ').trim()

function idrefText(el: Element, attribute: string) {
  const ids = el.getAttribute(attribute)?.split(/\s+/).filter(Boolean) ?? []
  const root = el.getRootNode() as Document | ShadowRoot // explicit: getElementById exists on both roots
  return collapse(ids.map((id) => root.getElementById?.(id)?.textContent ?? '').join(' '))
}

/**
 * What screen readers call an item: its `aria-label`, `aria-labelledby` or `data-label`, else its
 * text without handles, buttons, fields and hidden decoration ("Write docs", not "⠿ Write docs Move up").
 */
export function itemName(item: Element) {
  const labelled = item.getAttribute('aria-label') ?? (item.hasAttribute('aria-labelledby') ? idrefText(item, 'aria-labelledby') : null)
  const own = labelled ?? item.getAttribute('data-label')
  if (own && collapse(own)) return collapse(own).slice(0, 80)
  const parts: string[] = []
  const walker = document.createTreeWalker(item, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (node) =>
      node instanceof Element && node !== item && node.matches(NOT_NAME) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  })
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeType === Node.TEXT_NODE) parts.push(node.nodeValue ?? '')
    else if (node instanceof HTMLImageElement && node.alt) parts.push(` ${node.alt} `)
    // Blocks separate words, as they do in accessible names: "Standup notes 9:30", not "notes9:30".
    else if (node instanceof Element && !getComputedStyle(node).display.startsWith('inline')) parts.push(' ')
  }
  const text = collapse(parts.join(''))
  return (text || collapse(item.textContent ?? '')).slice(0, 80)
}

/** The accessible name of a list: its host's `aria-label` or `aria-labelledby`, else the list's. */
export function listName(host: Element, list: Element | null) {
  for (const el of [host, list]) {
    if (!el) continue
    const label = el.getAttribute('aria-label')
    if (label && collapse(label)) return collapse(label)
    if (el.hasAttribute('aria-labelledby')) {
      const text = idrefText(el, 'aria-labelledby')
      if (text) return text
    }
  }
  return ''
}

/** A handle without a name of its own: no label, and no letters or digits in its text (an icon, "⠿"). */
export function isUnnamed(handle: Element) {
  if (handle.hasAttribute('aria-label') || handle.hasAttribute('aria-labelledby') || handle.hasAttribute('title')) return false
  const image = handle.querySelector('img[alt]:not([alt=""]), svg[aria-label], [role="img"][aria-label]')
  return !image && !/[\p{L}\p{N}]/u.test(handle.textContent ?? '')
}

/* ================================================================ items */

/** Element children that are never items: the drag placeholder and inert template content. */
export const isItem = (el: Element) => !el.hasAttribute('data-dnd-placeholder') && !/^(template|script|style)$/.test(el.localName)

export const itemsOf = (list: Element | null | undefined) => (list ? [...list.children].filter(isItem) : [])

export const valueOf = (item: Element) => item.getAttribute('data-value') ?? ''

/** The next item after `el` in its list, skipping text and non-items. */
function nextItem(el: Element) {
  let next = el.nextElementSibling
  while (next && !isItem(next)) next = next.nextElementSibling
  return next
}

/** Puts `order` into `list` in that sequence, moving as few nodes as possible (with moveBefore where it exists). */
export function arrange(list: Element, order: readonly Element[]) {
  const current = itemsOf(list)
  if (current.length === order.length && current.every((el, i) => el === order[i])) return
  const anchor = current.at(-1)?.nextSibling ?? null
  for (let i = order.length - 1; i >= 0; i--) {
    const el = order[i]
    if (!el) continue
    const next = order[i + 1] ?? null
    if (el.parentNode === list && nextItem(el) === next) continue
    moveNode(list, el, next ?? (anchor && anchor.parentNode === list && anchor !== el ? anchor : null))
  }
}

/** Moves `item` into `list` so it becomes item number `index` (of the list without it). */
export function place(list: Element, item: Element, index: number) {
  const others = itemsOf(list).filter((el) => el !== item)
  const next = others[index] ?? null
  const anchor = next ?? others.at(-1)?.nextSibling ?? null
  moveNode(list, item, anchor && anchor.parentNode === list && anchor !== item ? anchor : null)
}

/* ================================================================ motion */

/** `--ease-out` at 250 ms: the same as the drag's own shifts and drop (DESIGN.md, Sortable). */
export const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'
export const SHIFT_MS = 250

/**
 * Runs `mutate` and animates `elements` from where they were to where they land (FLIP), with
 * Web Animations on `translate`: nothing is written to the style attribute. Instant when `animate`
 * is false (keyboard-initiated moves, reduced motion).
 */
export function flip(elements: Iterable<Element>, mutate: () => void, animate: boolean) {
  const before = animate ? new Map([...elements].map((el) => [el, el.getBoundingClientRect()])) : undefined
  mutate()
  if (!before) return
  for (const [el, rect] of before) {
    if (!el.isConnected || !(el instanceof HTMLElement || el instanceof SVGElement)) continue
    const now = el.getBoundingClientRect()
    const dx = rect.left - now.left
    const dy = rect.top - now.top
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue
    el.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], { duration: SHIFT_MS, easing: EASE_OUT, composite: 'add' })
  }
}

/* ================================================================ lists and groups */

export type Reason = 'drag' | 'command'

export interface ReorderDetail {
  item: Element
  value: string
  from: number
  to: number
  fromList: HTMLElement
  toList: HTMLElement
  order: string[]
  items: Element[]
  reason: Reason
}

/** What the registry needs from each connected <sortable-list>. */
export interface ListHandle {
  host: HTMLElement
  list(): HTMLElement | null
  mode(): 'dom' | 'event'
  /** The group key: the `group` attribute, or a key of its own. */
  group(): string
  /** Dispatches on the host; `false` when a cancelable event was canceled. */
  emit(type: 'beforereorder' | 'reorder', detail: ReorderDetail): boolean
  /** Recomputes the drag states from the DOM. */
  refresh(): void
  /** After a move landed (or was put back): items, form value and move buttons, synchronously. */
  settled(detail: ReorderDetail | undefined): void
  /** Re-checks which move buttons can act (a list they point at may have just arrived). */
  buttons(): void
  /** Whether a move button is about one of this list's items. */
  owns(source: Element | null | undefined): boolean
  /** Whether the move a button asks for can happen from this list. */
  canMove(source: Element | null | undefined): boolean
  /** Runs the move a button asks for. */
  run(source: Element | null | undefined): void
  /** The first order of this list, which form reset brings back. */
  initial(): readonly Element[]
  /** The form value changed through a person's move: fires native `input` and `change`. */
  changed(): void
}

export const byHost = new WeakMap<Element, ListHandle>()
export const byList = new WeakMap<Element, ListHandle>()
const groups = new Map<string, Set<ListHandle>>()

let buttonsQueued = false

/** Move buttons can point at another list (`data-list`): every list re-checks them when lists come and go. */
export function recheckButtons() {
  if (buttonsQueued) return
  buttonsQueued = true
  queueMicrotask(() => {
    buttonsQueued = false
    for (const members of groups.values()) for (const member of members) member.buttons()
  })
}

export function register(handle: ListHandle) {
  const key = handle.group()
  let members = groups.get(key)
  if (!members) groups.set(key, (members = new Set()))
  members.add(handle)
  byHost.set(handle.host, handle)
  recheckButtons()
  return () => {
    members.delete(handle)
    if (!members.size && groups.get(key) === members) groups.delete(key)
    if (byHost.get(handle.host) === handle) byHost.delete(handle.host)
    recheckButtons()
  }
}

export const membersOf = (key: string) => [...(groups.get(key) ?? [])]

/** The item being dragged in a group right now: the library marks it while it follows the pointer. */
export function draggedIn(key: string) {
  for (const member of membersOf(key)) {
    const found = member.list()?.querySelector(':scope > [data-dnd-dragging]')
    if (found) return { item: found, handle: member }
  }
  return undefined
}

/**
 * The first order of each list, kept across mounts: a list that leaves the page and comes back
 * (a framework re-mount, a swapped page region) still resets to the order it had first, like the
 * default value of a native control.
 */
export const defaults = new WeakMap<Element, Element[]>()

/** Handle names this element wrote, so it stops managing a name that someone else changed. */
export const namedHandles = new WeakMap<Element, string>()

/** The list handle an item lives in now. */
export const handleOfItem = (item: Element) => (item.parentElement ? byList.get(item.parentElement) : undefined)

/* ================================================================ moves */

export interface Change {
  handle: ListHandle
  /** The list's items in their new order. */
  order: Element[]
}

export interface Move {
  item: Element
  from: number
  to: number
  fromHandle: ListHandle
  toHandle: ListHandle
  reason: Reason
  changes: Change[]
}

export const detailOf = (move: Move, change: Change): ReorderDetail => ({
  item: move.item,
  value: valueOf(move.item),
  from: move.from,
  to: move.to,
  fromList: move.fromHandle.host,
  toList: move.toHandle.host,
  order: change.order.map(valueOf),
  items: change.order,
  reason: move.reason,
})

/**
 * Asks every list whose order changes (`beforereorder`, the list the item leaves first), then
 * lands the move (`apply`) and reports it (`reorder`), or puts it back (`revert`) when any list
 * refused. Returns whether the move landed. A drag was asked already, before its drop (`asked`).
 */
export function commit(move: Move, apply: () => void, revert: () => void, asked = false) {
  const details = move.changes.map((change) => [change, detailOf(move, change)] as const)
  const allowed = asked || details.every(([change, detail]) => change.handle.emit('beforereorder', detail))
  if (!allowed) {
    revert()
    for (const [change] of details) change.handle.settled(undefined)
    return false
  }
  apply()
  // Items, form value and move buttons first, so `reorder` listeners read the new state.
  for (const [change, detail] of details) change.handle.settled(detail)
  // Buttons of other lists can be about the items that moved (a card's buttons travel with it).
  recheckButtons()
  for (const [change, detail] of details) change.handle.emit('reorder', detail)
  // Like a native control, every list whose value changed fires input and change.
  for (const [change] of details) change.handle.changed()
  return true
}

/**
 * The drag controller reports a drop once per list whose order changed, synchronously in one
 * loop. The reports of one drop are collected here and committed together in a microtask, so
 * every list can still refuse the move.
 */
const drops = new Map<Element, { reports: Map<ListHandle, Element[]>; resolve: (reports: Map<ListHandle, Element[]>) => void }>()

export function collectDrop(item: Element, handle: ListHandle, order: Element[], onReady: (reports: Map<ListHandle, Element[]>) => void) {
  let entry = drops.get(item)
  if (!entry) {
    const reports = new Map<ListHandle, Element[]>()
    entry = { reports, resolve: onReady }
    drops.set(item, entry)
    queueMicrotask(() => {
      drops.delete(item)
      entry?.resolve(reports)
    })
  }
  entry.reports.set(handle, order)
}
