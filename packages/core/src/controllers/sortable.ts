import { CollisionPriority, configure, type UniqueIdentifier } from '@dnd-kit/abstract'
import { Accessibility, DragDropManager, Droppable, Feedback, type DragEndEvent, type DragOverEvent } from '@dnd-kit/dom'
import { isSortable, Sortable } from '@dnd-kit/dom/sortable'
import { getCurrentScope, onScopeDispose, toValue, watch, type MaybeRefOrGetter } from 'vue'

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

export interface SortableAnnouncements {
  /** `Picked up Milk. Position 1 of 3.` */
  start: (name: string, position: number, total: number) => string
  /** `Milk moved to position 2 of 3.` */
  over: (name: string, position: number, total: number) => string
  /** `Milk dropped at position 2 of 3.` */
  drop: (name: string, position: number, total: number) => string
  /** `Movement canceled. Milk returned to position 1 of 3.` */
  cancel: (name: string, position: number, total: number) => string
}

export interface SortableOptions {
  /** The list's items in order, for example the slotted `li` elements. Items live inside the list element. */
  items: MaybeRefOrGetter<readonly Element[] | null | undefined>
  /** Drag only from this part of each item: a selector inside the item, or a function. */
  handle?: string | ((item: Element) => Element | null | undefined)
  /** Lists with the same group exchange items. */
  group?: string
  /** `dom` (default) keeps the moved nodes; `event` restores the DOM and only reports. */
  mode?: 'dom' | 'event'
  disabled?: MaybeRefOrGetter<boolean | undefined>
  /** Called once per list whose order changed, after the drop has settled. */
  onReorder?: (detail: SortableReorder) => void
  /** Localized announcements; positions are 1-based. The first list of a group decides. */
  announcements?: Partial<SortableAnnouncements>
  /** Screen-reader instructions for the drag handles. The first list of a group decides. */
  instructions?: string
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

interface ListState {
  id: string
  el: HTMLElement
  mode: 'dom' | 'event'
  sortables: Map<Element, Sortable>
  container: Droppable | undefined
  options: SortableOptions
  sync(): void
}

interface Shared {
  manager: DragDropManager
  lists: Set<ListState>
  dragging: boolean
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

function label(el: Element | null | undefined) {
  if (!el) return ''
  const text = el.getAttribute('aria-label') ?? el.textContent ?? ''
  return text.replace(/\s+/g, ' ').trim().slice(0, 80)
}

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

function createShared(key: string | undefined, options: SortableOptions): Shared {
  const lists = new Set<ListState>()
  const text = { ...DEFAULT_ANNOUNCEMENTS, ...options.announcements }
  const listOf = (group: UniqueIdentifier | undefined) => [...lists].find((list) => list.id === group)
  const totalOf = (group: UniqueIdentifier | undefined) =>
    [...lists].reduce((sum, list) => sum + [...list.sortables.values()].filter((entry) => entry.group === group).length, 0)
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
            // Plain names for the generated instruction and live-region ids.
            idPrefix: { description: 'sortable-instructions', announcement: 'sortable-announcement' },
            screenReaderInstructions: { draggable: options.instructions ?? DEFAULT_INSTRUCTIONS },
            announcements: {
              dragstart: ({ operation: { source } }) =>
                isSortable(source) ? text.start(label(source.element), source.sortable.index + 1, totalOf(source.sortable.group)) : undefined,
              // Announced from the hovered item, whose place the dragged one is about to take; hovering
              // itself (right after pick-up, and after each move) is not a move.
              dragover: ({ operation: { source, target } }) => {
                if (!isSortable(source) || !target) return undefined
                if (!isSortable(target)) return [...lists].some((list) => list.container === target) ? text.over(label(source.element), 1, 1) : undefined
                if (target.sortable === source.sortable) return undefined
                const joins = target.sortable.group !== source.sortable.group
                return text.over(label(source.element), target.sortable.index + 1, totalOf(target.sortable.group) + (joins ? 1 : 0))
              },
              dragend: ({ operation: { source }, canceled }) => {
                if (!isSortable(source)) return undefined
                const { sortable } = source
                return canceled
                  ? text.cancel(label(source.element), sortable.initialIndex + 1, totalOf(sortable.initialGroup))
                  : text.drop(label(source.element), sortable.index + 1, totalOf(sortable.group))
              },
            },
          })
        }
        // Keyboard moves don't animate (DESIGN.md); pointer drops settle with `--ease-out`.
        if (plugin === Feedback) return Feedback.configure({ keyboardTransition: null, dropAnimation: { duration: 250, easing: EASE_OUT } })
        return plugin
      }),
  })

  /** Where the dragged node was, to put it back in `event` mode. */
  let origin: { element: Element; parent: Node & ParentNode; next: Node | null } | undefined

  const shared: Shared = {
    manager,
    lists,
    dragging: false,
    destroy() {
      for (const unsubscribe of subscriptions) unsubscribe()
      manager.destroy()
      if (key !== undefined && groups.get(key) === shared) groups.delete(key)
    },
  }

  const settle = () => {
    shared.dragging = false
    for (const list of lists) list.sync()
  }

  const subscriptions = [
    manager.monitor.addEventListener('beforedragstart', ({ operation: { source } }) => {
      shared.dragging = true
      const element = source?.element
      origin = element?.parentNode ? { element, parent: element.parentNode, next: element.nextSibling } : undefined
    }),

    // Dropping into an empty list: its container is the only target, so the item moves there.
    manager.monitor.addEventListener('dragover', (event: DragOverEvent) => {
      const { source, target } = event.operation
      if (!isSortable(source) || !target || isSortable(target)) return
      const list = [...lists].find((entry) => entry.container === target)
      const node = source.sortable.element
      if (!list || !node || source.sortable.group === list.id) return
      const previous = listOf(source.sortable.group)
      moveNode(list.el, node, null)
      source.sortable.group = list.id
      source.sortable.index = 0
      if (!previous) return
      // Close the gap the item left behind.
      const rest = [...lists]
        .flatMap((entry) => [...entry.sortables.values()])
        .filter((entry) => entry !== source.sortable && entry.group === previous.id)
        .toSorted((a, b) => a.index - b.index)
      rest.forEach((entry, index) => (entry.index = index))
    }),

    manager.monitor.addEventListener('dragend', (event: DragEndEvent) => {
      const { source } = event.operation
      const moved = origin
      origin = undefined
      if (!isSortable(source) || event.canceled) {
        void whenIdle(manager).then(settle)
        return
      }
      const { sortable } = source
      const from = sortable.initialIndex
      const to = sortable.index
      const sourceList = listOf(sortable.initialGroup)
      const targetList = listOf(sortable.group)
      const item = source.element
      if (!sourceList || !targetList || !item || (sourceList === targetList && from === to)) {
        void whenIdle(manager).then(settle)
        return
      }
      const involved = [...new Set([sourceList, targetList])]
      const orders = new Map(involved.map((list) => [list, orderOf(list)]))
      void whenIdle(manager).then(() => {
        if (involved.some((list) => list.mode === 'event')) {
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
        for (const list of involved) {
          list.options.onReorder?.({ item, from, to, source: sourceList.el, target: targetList.el, order: orders.get(list) ?? [] })
        }
      })
    }),
  ]

  if (key !== undefined) groups.set(key, shared)
  return shared
}

/**
 * Makes the items of `list` reorderable with pointer, touch and keyboard (Space or Enter picks
 * up, arrows move, Space or Enter drops, Escape cancels), with screen-reader announcements.
 * Recipes should also offer move buttons (WCAG 2.5.7).
 */
export function useSortable(list: MaybeRefOrGetter<HTMLElement | null | undefined>, options: SortableOptions) {
  const mode = options.mode ?? 'dom'

  const resolveHandle = (item: Element) => {
    const { handle } = options
    if (!handle) return undefined
    return (typeof handle === 'string' ? item.querySelector(handle) : handle(item)) ?? undefined
  }

  const stop = watch(
    () => toValue(list),
    (el, _, onCleanup) => {
      if (!el) return
      const shared = (options.group !== undefined ? groups.get(options.group) : undefined) ?? createShared(options.group, options)
      const { manager } = shared
      const state: ListState = { id: `list-${++sequence}`, el, mode, sortables: new Map(), container: undefined, options, sync }
      // Grouped lists also accept drops on the list itself, so an empty list can receive items.
      if (options.group !== undefined) {
        state.container = new Droppable({ id: state.id, element: el, collisionPriority: CollisionPriority.Low }, manager)
      }
      shared.lists.add(state)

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
          if (sortable) {
            sortable.index = index
            sortable.group = state.id
            sortable.handle = resolveHandle(item)
            sortable.disabled = disabled
          } else {
            sortable = new Sortable(
              { id: idFor(item), index, element: item, handle: resolveHandle(item), group: state.id, transition: SHIFT, disabled },
              manager,
            )
          }
          state.sortables.set(item, sortable)
        })
        if (state.container) state.container.disabled = items.length > 0
      }

      const stopItems = watch([() => toValue(options.items), () => toValue(options.disabled)], sync, { immediate: true })

      onCleanup(() => {
        stopItems()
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

  return { stop }
}
