import { CollisionPriority, configure, type UniqueIdentifier } from '@dnd-kit/abstract'
import {
  Accessibility,
  DragDropManager,
  Droppable,
  Feedback,
  PointerActivationConstraints,
  PointerSensor,
  StyleInjector,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/dom'
import { isSortable, Sortable } from '@dnd-kit/dom/sortable'
import { getCurrentScope, onScopeDispose, shallowRef, toValue, watch, type MaybeRefOrGetter, type ShallowRef } from '../reactivity'
import { useLiveRegion } from './live-region'

// Reorderable lists on `@dnd-kit/dom`: pointer, touch and keyboard sensors, auto-scroll,
// drag feedback and screen-reader announcements. Lists that share a `group` share one manager,
// so items move between them (kanban).
//
// Modes:
// - `dom` (plain HTML): dnd-kit reorders the nodes while dragging. This controller moves nodes
//   itself only when it has to (a drop into an empty list, or a DOM that drifted from the final
//   order), with `moveBefore()` where available so moved nodes keep focus and state.
// - `event` (framework-owned DOM): after the drop the dragged node goes back where it was, and
//   `onReorder` reports the new order for the framework to render.
//
// Around the library:
// - announcements go through `useLiveRegion` (the library's own region sits in <body>, which is
//   inert while a modal dialog is open), and `over` is built once the item has moved;
// - `onBeforeReorder` can refuse a drop before its animation; a refused drop is a cancel, and a
//   canceled drop between lists goes back to the list it came from;
// - keyboard drags don't animate (DESIGN.md) and keep focus on the grip;
// - grips don't carry `aria-pressed="false"` or the deprecated `aria-grabbed` at rest;
// - the library's styles never become `<style>` elements, which a strict `style-src` blocks: its
//   drag feedback rules are adopted once per root as a constructable sheet, in `@layer ui.mechanics`.

export interface SortableReorder {
  /** The item that moved. */
  item: Element
  /** Its index before the drag, in the list it came from. */
  from: number
  /** Its index after the drop, in the list it was dropped in. */
  to: number
  /** The list it came from. */
  source: Element
  /** The list it was dropped in (the same as `source` for a reorder within one list). */
  target: Element
  /** This list's items in their new order. */
  order: Element[]
}

/** What an announcement is about. */
export interface SortableAnnouncementContext {
  /** The item being dragged. */
  item: Element
  /** The list the drag started in. */
  sourceList: Element
  /** The list the item is in now (the same as `sourceList` within one list). */
  targetList: Element
}

type Announce = (name: string, position: number, total: number, context: SortableAnnouncementContext) => string

export interface SortableAnnouncements {
  /** `Picked up Milk. Position 1 of 3.` */
  start: Announce
  /** `Milk moved to position 2 of 3.` Built once the item has moved; spoken after it rests for 500 ms. */
  over: Announce
  /** `Milk dropped at position 2 of 3.` */
  drop: Announce
  /** `Movement canceled. Milk returned to position 1 of 3.` The item is back in its list when it is built. */
  cancel: Announce
}

/** The drag in a group right now. */
export interface SortableDragState {
  /** `dragging` while the item follows the input, `dropping` until the drop has settled. */
  status: 'idle' | 'dragging' | 'dropping'
  /** How the drag started: keyboard drags don't animate. */
  modality: 'pointer' | 'keyboard' | null
  /** The dragged item. */
  item: Element | null
  /** The list that holds the item now. */
  list: Element | null
}

export interface SortableOptions {
  /** The list's items in order, for example the slotted `li` elements. Items live inside the list element. */
  items: MaybeRefOrGetter<readonly Element[] | null | undefined>
  /** Drag only from this part of each item: a selector inside the item, or a function. */
  handle?: MaybeRefOrGetter<string | ((item: Element) => Element | null | undefined) | undefined>
  /** Lists with the same group exchange items. */
  group?: MaybeRefOrGetter<string | undefined>
  /** `dom` (default) keeps the moved nodes; `event` restores the DOM and only reports. Read at each drop. */
  mode?: MaybeRefOrGetter<'dom' | 'event' | undefined>
  disabled?: MaybeRefOrGetter<boolean | undefined>
  /**
   * Called at the drop, before its animation, once per list whose order would change (the list
   * the item leaves first). Returning `false` refuses the move: the drop counts as a cancel.
   */
  onBeforeReorder?: (detail: SortableReorder) => boolean | void
  /** Called once per list whose order changed, after the drop has settled. */
  onReorder?: (detail: SortableReorder) => void
  /** Localized announcements; positions are 1-based; `''` says nothing. The first list of a group decides. */
  announcements?: MaybeRefOrGetter<Partial<SortableAnnouncements> | undefined>
  /** Screen-reader instructions for the drag handles. The first list of a group decides. */
  instructions?: MaybeRefOrGetter<string | undefined>
  /**
   * What announcements call an item. Default: its `aria-label`, `aria-labelledby` or `data-label`,
   * else its text without controls, handles and `aria-hidden` decoration. The first list of a group decides.
   */
  itemName?: (item: Element) => string
}

const DEFAULT_ANNOUNCEMENTS: SortableAnnouncements = {
  start: (name, position, total) => `Picked up ${name}. Position ${position} of ${total}.`,
  over: (name, position, total) => `${name} moved to position ${position} of ${total}.`,
  drop: (name, position, total) => `${name} dropped at position ${position} of ${total}.`,
  cancel: (name, position, total) => `Movement canceled. ${name} returned to position ${position} of ${total}.`,
}

const DEFAULT_INSTRUCTIONS =
  'To pick up an item, press Space or Enter. Use the arrow keys to move it, then press Space or Enter to drop it, or Escape to cancel.'

/** `--ease-out`: other items make room quickly. */
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'
const SHIFT = { duration: 250, easing: EASE_OUT, idle: false }
/** How long an item rests on a new place before `over` is spoken (the library's own debounce). */
const OVER_DELAY = 500

/**
 * The library's drag feedback rules (the lifted item in the top layer, the invisible placeholder),
 * in `@layer ui.mechanics` and adopted as a constructable sheet: no `<style>` element, no layer
 * named after the library. Idle nodes never match them.
 */
const FEEDBACK_RULES = `@layer ui.mechanics {
:where([data-dnd-dragging]) {
  position: fixed !important;
  pointer-events: none !important;
  touch-action: none;
  z-index: calc(infinity);
  top: var(--dnd-top, 0px) !important;
  left: var(--dnd-left, 0px) !important;
  right: unset !important;
  bottom: unset !important;
  width: var(--dnd-width, auto);
  max-width: var(--dnd-width, auto);
  height: var(--dnd-height, auto);
  max-height: var(--dnd-height, auto);
  margin: 0;
  overflow: visible;
  transform: var(--dnd-transform, none) !important;
  transition: var(--dnd-transition) !important;
  will-change: translate;
}
:where([data-dnd-dragging]) * {
  pointer-events: none !important;
}
:where([data-dnd-dragging]:not([data-dnd-dropping])) {
  translate: var(--dnd-translate) !important;
}
:where([data-dnd-dragging][style*="--dnd-scale"]) {
  scale: var(--dnd-scale) !important;
  transform-origin: var(--dnd-transform-origin) !important;
}
:where([data-dnd-dragging])::backdrop,
:where([data-dnd-overlay]:not([data-dnd-dragging])) {
  display: none;
  visibility: hidden;
}
:where([data-dnd-placeholder]) {
  transition: none;
}
:where([data-dnd-placeholder="hidden"]) {
  visibility: hidden;
}
}`

interface ListState {
  id: string
  el: HTMLElement
  sortables: Map<Element, Sortable>
  container: Droppable | undefined
  options: SortableOptions
  sync(): void
}

interface Shared {
  id: string
  manager: DragDropManager
  lists: Set<ListState>
  dragging: boolean
  drag: ShallowRef<SortableDragState>
  destroy(): void
}

const groups = new Map<string, Shared>()
const ids = new WeakMap<Element, string>()
let sequence = 0

function idFor(el: Element) {
  let id = ids.get(el)
  if (!id) ids.set(el, (id = `item-${++sequence}`))
  return id
}

const supportsMoveBefore = typeof Element !== 'undefined' && 'moveBefore' in Element.prototype

/** Inserts `node` before `before` (or last), keeping focus, playback and animations where `moveBefore()` exists. */
export function moveNode(parent: Node & ParentNode, node: Node, before: Node | null) {
  const reference = before && before.parentNode === parent && before !== node ? before : null
  if (supportsMoveBefore && node.isConnected && parent.isConnected && node.getRootNode() === parent.getRootNode()) {
    try {
      parent.moveBefore(node, reference)
      return
    } catch {
      // A move the platform can't keep atomic falls back to a plain insert.
    }
  }
  parent.insertBefore(node, reference)
}

/* ------------------------------------------------------------------ styles */

/** Roots the drag feedback rules were adopted in. */
const feedbackRoots = new WeakSet<Document | ShadowRoot>()
let feedbackSheet: CSSStyleSheet | undefined

/** Adopts the drag feedback rules in the root of `el` (and the document), once each. */
function adoptFeedback(el: Element) {
  const roots = [el.ownerDocument, el.getRootNode()].filter((root): root is Document | ShadowRoot => root instanceof Document || root instanceof ShadowRoot)
  for (const root of roots) {
    if (feedbackRoots.has(root)) continue
    feedbackRoots.add(root)
    if (!feedbackSheet) {
      feedbackSheet = new CSSStyleSheet()
      feedbackSheet.replaceSync(FEEDBACK_RULES)
    }
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, feedbackSheet]
  }
}

/** Rules the library's plugins register while a manager of ours is built: shown only during a drag. */
const dragRules = new WeakMap<object, Set<string>>()
/** The manager being built right now: its plugins register their rules in the constructor. */
let building: object | undefined
let patched = false

/**
 * The library injects its plugins' CSS as `<style>` elements in documents. Managers built here
 * take the rules instead: the feedback rules are adopted up front (FEEDBACK_RULES), the rest
 * (the grabbing cursor, no text selection) only while a drag runs.
 */
function takeOverStyles() {
  if (patched) return
  patched = true
  const original = StyleInjector.prototype.register
  StyleInjector.prototype.register = function register(this: StyleInjector, cssRules: string) {
    const owner = building ?? (this as unknown as { manager?: object }).manager // explicit: `manager` is protected in the typings
    const rules = owner ? dragRules.get(owner) : undefined
    if (!rules) return original.call(this, cssRules)
    if (!cssRules.includes('data-dnd-')) rules.add(cssRules)
    return () => {
      rules.delete(cssRules)
    }
  }
}

/** Adopts the drag-time rules of `manager` in `roots` until the returned cleanup runs. */
function adoptDragRules(manager: object, roots: Iterable<Document | ShadowRoot>) {
  const rules = [...(dragRules.get(manager) ?? [])]
  if (!rules.length) return () => {}
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(`@layer ui.mechanics { ${rules.join('\n')} }`)
  const adopted = [...new Set(roots)]
  for (const root of adopted) root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet]
  return () => {
    for (const root of adopted) root.adoptedStyleSheets = root.adoptedStyleSheets.filter((entry) => entry !== sheet)
  }
}

/* ------------------------------------------------------------------ names */

/** Controls and decoration inside an item that are not part of its name. */
const NOT_NAME = 'button, input, select, textarea, [data-part="handle"], [aria-hidden="true"], [hidden], template, script, style'

const collapse = (text: string) => text.replace(/\s+/g, ' ').trim()

/**
 * What screen readers call an item: its `aria-label`, `aria-labelledby` or `data-label`, else its
 * text without handles, controls, fields and hidden decoration ("Write docs", not "⠿ Write docs Move up").
 */
function defaultItemName(item: Element, handle?: Element | null) {
  let own = item.getAttribute('aria-label')
  if (own === null && item.hasAttribute('aria-labelledby')) {
    const root = item.getRootNode() as Document | ShadowRoot // explicit: getElementById exists on both roots
    own = (item.getAttribute('aria-labelledby') ?? '')
      .split(/\s+/)
      .map((id) => (id ? (root.getElementById?.(id)?.textContent ?? '') : ''))
      .join(' ')
  }
  own ??= item.getAttribute('data-label')
  if (own && collapse(own)) return collapse(own).slice(0, 80)
  const parts: string[] = []
  const walker = document.createTreeWalker(item, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (node) =>
      node instanceof Element && node !== item && (node === handle || node.matches(NOT_NAME)) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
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

/* ------------------------------------------------------------------ helpers */

/** In document order. */
function ordered(elements: Iterable<Element>) {
  return [...elements].toSorted((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
}

/** Resolves once the drop animation has finished and the manager is idle again. */
function whenIdle(manager: DragDropManager) {
  return new Promise<void>((resolve) => {
    const started = performance.now()
    const check = () => {
      if (manager.dragOperation.status.idle || performance.now() - started > 3000) resolve()
      else requestAnimationFrame(check)
    }
    requestAnimationFrame(check)
  })
}

/** Puts `order` into `list` in that sequence with as few moves as possible. */
function applyOrder(list: HTMLElement, order: readonly Element[]) {
  const present = ordered(order.filter((el) => el.parentNode === list))
  if (present.length !== order.length || present.every((el, i) => el === order[i])) return
  let before = present.at(-1)?.nextSibling ?? null
  for (let i = order.length - 1; i >= 0; i--) {
    const el = order[i]
    if (!el) continue
    if (el.nextSibling !== before) moveNode(list, el, before)
    before = el
  }
}

function resolveHandle(options: SortableOptions, item: Element) {
  const handle = toValue(options.handle)
  if (!handle) return undefined
  if (typeof handle === 'function') return handle(item) ?? undefined
  try {
    return item.querySelector(handle) ?? undefined
  } catch {
    return undefined
  }
}

const IDLE: SortableDragState = Object.freeze({ status: 'idle', modality: null, item: null, list: null })

function createShared(key: string | undefined, first: SortableOptions): Shared {
  const lists = new Set<ListState>()
  const id = `group-${++sequence}`
  const { announce } = useLiveRegion()
  const drag = shallowRef<SortableDragState>(IDLE)

  /** The list whose options speak for the group: the first one. */
  const lead = () => [...lists][0]?.options ?? first
  const text = () => ({ ...DEFAULT_ANNOUNCEMENTS, ...toValue(lead().announcements) })
  const nameOf = (item: Element | null | undefined) => {
    if (!item) return ''
    const custom = lead().itemName
    if (custom) return custom(item)
    const list = [...lists].find((entry) => entry.sortables.has(item))
    return defaultItemName(item, list ? resolveHandle(list.options, item) : null)
  }
  const say = (message: string) => {
    if (message) announce(message)
  }

  const listOf = (group: UniqueIdentifier | undefined) => [...lists].find((list) => list.id === group)
  const allSortables = () => [...lists].flatMap((list) => [...list.sortables.values()])
  const totalOf = (group: UniqueIdentifier | undefined) => new Set(allSortables().filter((entry) => entry.group === group)).size
  /** The model order of a list: dnd-kit's (optimistic) indices, which are the new order in both modes. */
  const orderOf = (list: ListState) =>
    [...lists]
      .flatMap((entry) => [...entry.sortables.entries()])
      .filter(([, sortable]) => sortable.group === list.id)
      .toSorted(([, a], [, b]) => a.index - b.index)
      .map(([element]) => element)

  const manager = new DragDropManager({
    plugins: (defaults) =>
      defaults.map((plugin) => {
        if (plugin === Accessibility) {
          return configure(Accessibility, {
            id,
            // Plain names for the generated instruction and live-region ids.
            idPrefix: { description: 'sortable-instructions', announcement: 'sortable-announcement' },
            screenReaderInstructions: { draggable: toValue(first.instructions) ?? DEFAULT_INSTRUCTIONS },
            // Announcements go through the shared live region (below).
            announcements: {},
          })
        }
        // Keyboard moves don't animate (DESIGN.md); pointer drops settle with `--ease-out`.
        if (plugin === Feedback) return Feedback.configure({ keyboardTransition: null, dropAnimation: { duration: 250, easing: EASE_OUT } })
        return plugin
      }),
    sensors: (defaults) =>
      defaults.map((sensor) =>
        sensor === PointerSensor
          ? PointerSensor.configure({
              // A press on a grip drags after 3 px; anywhere else (a whole item) only after a 250 ms hold.
              activationConstraints: (event, source) => {
                const target = event.target
                const handle = source.handle
                if (handle && target instanceof Node && (handle === target || handle.contains(target))) {
                  return [new PointerActivationConstraints.Distance({ value: 3 })]
                }
                return [new PointerActivationConstraints.Delay({ value: 250, tolerance: 5 })]
              },
            })
          : sensor,
      ),
  })

  /** Where the dragged node was, to put it back in `event` mode. */
  let origin: { element: Element; parent: Node & ParentNode; next: Node | null } | undefined
  let overTimer: ReturnType<typeof setTimeout> | undefined // explicit: the timer handle type differs between DOM and Node typings
  let unadopt = () => {}
  let focusWatch: MutationObserver | undefined
  /** Keyboard drags: each sortable's own transition, to restore when the drag settles. */
  const transitions = new Map<Sortable, Sortable['transition']>()

  const shared: Shared = {
    id,
    manager,
    lists,
    dragging: false,
    drag,
    destroy() {
      for (const unsubscribe of subscriptions) unsubscribe()
      clearTimeout(overTimer)
      unadopt()
      focusWatch?.disconnect()
      manager.destroy()
      if (key !== undefined && groups.get(key) === shared) groups.delete(key)
    },
  }

  const context = (item: Element, sortable: { initialGroup: UniqueIdentifier | undefined; group: UniqueIdentifier | undefined }) => {
    const sourceList = listOf(sortable.initialGroup)?.el ?? item.parentElement ?? item
    const targetList = listOf(sortable.group)?.el ?? sourceList
    return { item, sourceList, targetList }
  }

  const settle = () => {
    shared.dragging = false
    focusWatch?.disconnect()
    focusWatch = undefined
    unadopt()
    unadopt = () => {}
    for (const [sortable, transition] of transitions) sortable.transition = transition
    transitions.clear()
    drag.value = IDLE
    for (const list of lists) list.sync()
  }

  /** Keyboard drags: the library moves the carried item with a plain insert, which drops focus. */
  const keepFocus = (element: Element, handle: Element | null | undefined) => {
    const active = document.activeElement
    if (active && active !== document.body && active.isConnected) return
    const target = handle ?? element
    if (target instanceof HTMLElement || target instanceof SVGElement) target.focus({ preventScroll: true })
  }

  /**
   * A drop canceled (or refused) over another list: the library only puts an item back inside the
   * list it started in, so it goes back to its origin list and index here, before the drop animation.
   */
  const restoreOrigin = (sortable: Sortable) => {
    const home = listOf(sortable.initialGroup)
    const element = sortable.element
    if (!home || !element || sortable.group === sortable.initialGroup) return
    const away = sortable.group
    const others = allSortables()
      .filter((entry) => entry !== sortable && entry.group === home.id && entry.element)
      .toSorted((a, b) => a.index - b.index)
      .map((entry) => entry.element as Element)
    const before = others[sortable.initialIndex] ?? others.at(-1)?.nextElementSibling ?? null
    home.el.insertBefore(element, before && before.parentNode === home.el ? before : null)
    sortable.group = sortable.initialGroup
    for (const group of [home.id, away]) {
      const members = allSortables().filter((entry) => entry.group === group && entry.element)
      ordered(members.map((entry) => entry.element as Element)).forEach((el, index) => {
        const entry = members.find((member) => member.element === el)
        if (entry) entry.index = index
      })
    }
  }

  const subscriptions = [
    manager.monitor.addEventListener('beforedragstart', ({ operation: { source } }) => {
      shared.dragging = true
      const element = source?.element
      origin = element?.parentNode ? { element, parent: element.parentNode, next: element.nextSibling } : undefined
    }),

    manager.monitor.addEventListener('dragstart', (event: DragStartEvent) => {
      const { source } = event.operation
      if (!isSortable(source) || !source.element) return
      const item = source.element
      const keyboard = typeof KeyboardEvent !== 'undefined' && event.nativeEvent instanceof KeyboardEvent
      const home = listOf(source.sortable.group)
      drag.value = { status: 'dragging', modality: keyboard ? 'keyboard' : 'pointer', item, list: home?.el ?? null }
      const roots = [document as Document | ShadowRoot, ...[...lists].map((list) => list.el.getRootNode()).filter((root): root is ShadowRoot => root instanceof ShadowRoot)]
      unadopt = adoptDragRules(manager, roots)
      if (keyboard) {
        // Keyboard moves don't animate: the other items take their places at once.
        for (const sortable of new Set(allSortables())) {
          transitions.set(sortable, sortable.transition)
          sortable.transition = null
        }
        const handle = source.handle
        focusWatch = new MutationObserver(() => keepFocus(item, handle))
        for (const list of lists) focusWatch.observe(list.el, { childList: true })
      }
      const { sortable } = source
      say(text().start(nameOf(item), sortable.index + 1, totalOf(sortable.group), context(item, sortable)))
    }),

    // Dropping into an empty list: its container is the only target, so the item moves there.
    manager.monitor.addEventListener('dragover', (event: DragOverEvent) => {
      const { source, target } = event.operation
      if (!isSortable(source) || !target) return
      if (!isSortable(target)) {
        const list = [...lists].find((entry) => entry.container === target)
        const node = source.sortable.element
        if (list && node && source.sortable.group !== list.id) {
          const previous = listOf(source.sortable.group)
          moveNode(list.el, node, null)
          source.sortable.group = list.id
          source.sortable.index = 0
          if (previous) {
            // Close the gap the item left behind.
            const rest = allSortables()
              .filter((entry) => entry !== source.sortable && entry.group === previous.id)
              .toSorted((a, b) => a.index - b.index)
            rest.forEach((entry, index) => (entry.index = index))
          }
        } else if (!list) return
      } else if (target.sortable === source.sortable) {
        // Hovering itself (right after pick-up, and after each move) is not a move.
        return
      }
      // Spoken once the item rests, and built then: the library moves it after this event.
      const { sortable } = source
      const item = source.element
      clearTimeout(overTimer)
      overTimer = setTimeout(() => {
        if (!item || drag.value.status !== 'dragging') return
        say(text().over(nameOf(item), sortable.index + 1, totalOf(sortable.group), context(item, sortable)))
      }, OVER_DELAY)
      requestAnimationFrame(() => {
        if (drag.value.status !== 'dragging' || drag.value.item !== item) return
        const list = listOf(sortable.group)?.el ?? null
        if (list !== drag.value.list) drag.value = { ...drag.value, list }
      })
    }),

    manager.monitor.addEventListener('dragend', (event: DragEndEvent) => {
      clearTimeout(overTimer)
      const { source } = event.operation
      const moved = origin
      origin = undefined
      if (!isSortable(source)) {
        void whenIdle(manager).then(settle)
        return
      }
      const { sortable } = source
      const item = source.element
      drag.value = { ...drag.value, status: 'dropping' }
      const from = sortable.initialIndex
      const to = sortable.index
      const sourceList = listOf(sortable.initialGroup)
      const targetList = listOf(sortable.group)
      const changed = !!sourceList && !!targetList && !!item && (sourceList !== targetList || from !== to)
      const involved = changed ? [...new Set([sourceList!, targetList!])] : []
      const orders = new Map(involved.map((list) => [list, orderOf(list)]))
      const detail = (list: ListState): SortableReorder => ({ item: item!, from, to, source: sourceList!.el, target: targetList!.el, order: orders.get(list) ?? [] })

      let canceled = event.canceled
      // Every list whose order changes can refuse the move, the list the item leaves first.
      if (!canceled && changed && involved.some((list) => list.options.onBeforeReorder?.(detail(list)) === false)) {
        canceled = true
        // The same event object reaches the library's own listeners next: the drop becomes a cancel.
        ;(event as { canceled: boolean }).canceled = true
        manager.dragOperation.canceled = true
      }

      if (canceled) {
        restoreOrigin(sortable)
        if (item) {
          const home = listOf(sortable.initialGroup)
          const total = home ? totalOf(home.id) : totalOf(sortable.initialGroup)
          say(text().cancel(nameOf(item), from + 1, total, { item, sourceList: home?.el ?? item.parentElement ?? item, targetList: home?.el ?? item.parentElement ?? item }))
        }
        void whenIdle(manager).then(settle)
        return
      }

      if (item) say(text().drop(nameOf(item), to + 1, totalOf(sortable.group), context(item, sortable)))
      if (!changed || !sourceList || !targetList || !item) {
        void whenIdle(manager).then(settle)
        return
      }
      void whenIdle(manager).then(() => {
        const eventMode = involved.some((list) => toValue(list.options.mode) === 'event')
        if (eventMode) {
          if (moved?.element === item) moveNode(moved.parent, item, moved.next)
        } else {
          for (const list of involved) applyOrder(list.el, orders.get(list) ?? [])
          // The item now lives in the target list: hand its sortable over.
          const owned = sourceList.sortables.get(item)
          if (owned && sourceList !== targetList) {
            sourceList.sortables.delete(item)
            targetList.sortables.set(item, owned)
          }
        }
        settle()
        for (const list of involved) list.options.onReorder?.(detail(list))
      })
    }),
  ]

  if (key !== undefined) groups.set(key, shared)
  return shared
}

/** Builds a group's manager with the library's style registrations taken over. */
function buildShared(key: string | undefined, options: SortableOptions) {
  takeOverStyles()
  const marker = {}
  dragRules.set(marker, new Set())
  building = marker
  try {
    const shared = createShared(key, options)
    // The rules registered while building belong to this manager from now on.
    dragRules.set(shared.manager, dragRules.get(marker) ?? new Set())
    return shared
  } finally {
    building = undefined
    dragRules.delete(marker)
  }
}

/**
 * Removes the deprecated `aria-grabbed` the library writes on grips, and `aria-pressed="false"` at
 * rest, which would make every grip a toggle button (§1.1: ARIA on managed parts). A lifted item's
 * grip keeps `aria-pressed="true"`.
 */
function tidyActivator(el: Element, dragging: boolean) {
  if (el.hasAttribute('aria-grabbed')) el.removeAttribute('aria-grabbed')
  if (!dragging && el.getAttribute('aria-pressed') === 'false') el.removeAttribute('aria-pressed')
}

/**
 * Makes the items of `list` reorderable with pointer, touch and keyboard (Space or Enter picks
 * up, arrows move, Space or Enter drops, Escape cancels), with screen-reader announcements.
 * Recipes should also offer move buttons (WCAG 2.5.7).
 */
export function useSortable(list: MaybeRefOrGetter<HTMLElement | null | undefined>, options: SortableOptions) {
  /** The group's drag, for states: follows the group the list is in. */
  const drag = shallowRef<SortableDragState>(IDLE)

  const stop = watch(
    [() => toValue(list), () => toValue(options.group)],
    ([el, group], _, onCleanup) => {
      if (!el) return
      adoptFeedback(el)
      const shared = (group !== undefined ? groups.get(group) : undefined) ?? buildShared(group, options)
      const { manager } = shared
      const state: ListState = { id: `list-${++sequence}`, el, sortables: new Map(), container: undefined, options, sync }
      // Grouped lists also accept drops on the list itself, so an empty list can receive items.
      if (group !== undefined) {
        state.container = new Droppable({ id: state.id, element: el, collisionPriority: CollisionPriority.Low }, manager)
      }
      shared.lists.add(state)
      const stopDrag = watch(shared.drag, (value) => (drag.value = value), { immediate: true })

      function sync() {
        if (shared.dragging && !manager.dragOperation.status.idle) return
        // The items ref can lag behind the DOM after a drop: keep what the list still contains.
        const candidates = new Set([...(toValue(options.items) ?? []), ...state.sortables.keys()])
        const items = ordered([...candidates].filter((item) => item.isConnected && item !== state.el && state.el.contains(item)))
        const keep = new Set(items)
        for (const [item, sortable] of state.sortables) {
          if (keep.has(item)) continue
          state.sortables.delete(item)
          // An item dropped into another list of the group keeps its sortable there.
          const owner = [...shared.lists].find((other) => other !== state && other.el.contains(item))
          if (owner) owner.sortables.set(item, sortable)
          else sortable.destroy()
        }
        const disabled = !!toValue(options.disabled)
        items.forEach((item, index) => {
          let sortable = state.sortables.get(item)
          if (!sortable) {
            // Adopt it from the list it was dropped from, if that list still holds it.
            const previous = [...shared.lists].find((other) => other !== state && other.sortables.has(item))
            sortable = previous?.sortables.get(item)
            previous?.sortables.delete(item)
          }
          const handle = resolveHandle(options, item)
          if (sortable) {
            sortable.index = index
            sortable.group = state.id
            sortable.handle = handle
            sortable.disabled = disabled
          } else {
            sortable = new Sortable({ id: idFor(item), index, element: item, handle, group: state.id, transition: SHIFT, disabled }, manager)
          }
          state.sortables.set(item, sortable)
          tidyActivator(handle ?? item, shared.dragging)
        })
        if (state.container) state.container.disabled = items.length > 0
      }

      const stopItems = watch([() => toValue(options.items), () => toValue(options.disabled), () => toValue(options.handle)], sync, { immediate: true })

      // Instructions follow the option (the first list of the group decides).
      const stopInstructions = watch(
        () => toValue(options.instructions),
        (instructions) => {
          if ([...shared.lists][0] !== state) return
          const node = document.getElementById(`sortable-instructions-${shared.id}`)
          const next = instructions ?? DEFAULT_INSTRUCTIONS
          if (node && node.textContent !== next) node.textContent = next
        },
      )

      // The library marks grips as toggle buttons; at rest they are plain buttons again.
      // Only activators: an author toggle button inside an item keeps its aria-pressed.
      const activators = () => new Set([...state.sortables.keys()].map((item) => resolveHandle(options, item) ?? item))
      const grips = new MutationObserver((records) => {
        const own = activators()
        for (const record of records) if (record.target instanceof Element && own.has(record.target)) tidyActivator(record.target, shared.dragging)
      })
      grips.observe(el, { subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'aria-grabbed'] })

      onCleanup(() => {
        stopItems()
        stopInstructions()
        stopDrag()
        grips.disconnect()
        drag.value = IDLE
        for (const sortable of state.sortables.values()) sortable.destroy()
        state.sortables.clear()
        state.container?.destroy()
        shared.lists.delete(state)
        if (!shared.lists.size) shared.destroy()
      })
    },
    { immediate: true },
  )

  if (getCurrentScope()) onScopeDispose(stop)

  return { stop, drag }
}
