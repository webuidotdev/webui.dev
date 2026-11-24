import {
  computed,
  keyboardInitiated,
  onScopeDispose,
  shallowRef,
  trackModality,
  useElement,
  useLiveRegion,
  useReducedMotion,
  useSortable,
  useStrings,
  watch,
  type SortableAnnouncements,
  type SortableReorder,
} from '@ui/core'
import * as en from '@ui/core/strings/en/sortable-list'
import type { SortableList } from './schema'
import { watchFieldsetDisabled } from './fieldset'
import {
  arrange,
  byHost,
  byList,
  collectDrop,
  commit,
  defaults,
  draggedIn,
  fill,
  flip,
  handleOfItem,
  isUnnamed,
  itemName,
  itemsOf,
  listName,
  membersOf,
  namedHandles,
  parseStrings,
  place,
  register,
  valueOf,
  type Change,
  type ListHandle,
  type Move,
  type ReorderDetail,
  type Strings,
} from './shared'

/** The behavior: runs once per mount, in an effect scope the element owns (docs/plan.md §3.4). */
export default function behavior() {
  // <sortable-list>: makes the element children of your list reorderable with a pointer, touch and
  // the keyboard. `useSortable` (@ui/core, on the drag and drop library) runs the drag itself:
  // sensors, auto-scroll, the lifted item in the top layer, the shifts and the drop, and the
  // screen-reader announcements. This component adds what the element promises around it: the
  // list and its items from your markup, groups that agree on a move before it lands
  // (`beforereorder`), `reorder`, the form value, `--move` for move buttons (WCAG 2.5.7), the drag
  // states, names for unnamed handles, and localized strings. It renders nothing and writes on
  // author nodes only what docs/contracts/element-api.md §1.1 allows (the reordering in `dom` mode
  // is its documented exception).
  //
  // Order in this file: state, then functions, then watchers and listeners.

  const { host, props, state, dispatch, onCommand, onFormReset, onFormStateRestore, setFormValue, warn } = useElement<typeof SortableList>()

  /* ================================================================ state */

  const reduced = useReducedMotion()
  const { announce } = useLiveRegion()
  trackModality()

  const warned = new Set<string>()
  /** Development warnings, once each; callers guard with import.meta.env.DEV so the text isn't shipped. */
  const warnOnce = (message: string) => {
    if (warned.has(message)) return
    warned.add(message)
    warn(message)
  }

  /** The list: the first `[data-part=items]` inside, else the first `<ul>` or `<ol>` child. */
  const findList = () =>
    host.querySelector<HTMLElement>('[data-part="items"]') ?? host.querySelector<HTMLElement>(':scope > :is(ul, ol)')
  const list = shallowRef(findList())
  /** Its items, in DOM order. Updated from a MutationObserver, never mid-drag. */
  const items = shallowRef<Element[]>(itemsOf(list.value))

  const fieldset = shallowRef(false)
  const disabled = computed(() => props.disabled || fieldset.value)
  /** The group key: lists that share it exchange items. A list without `group` has a key of its own. */
  const ownKey = `\u0000${Math.random().toString(36).slice(2)}`
  const groupKey = computed(() => props.group.trim() || ownKey)
  const grouped = computed(() => props.group.trim() !== '')
  const mode = computed(() => (props.mode === 'event' ? 'event' : 'dom'))
  const handleSelector = computed(() => props.handle.trim() || '[data-part="handle"]')

  /** The strings in the list's language (packs load on demand); `announcements` overrides them. */
  const t = useStrings({
    sortStart: en.sortStart,
    sortOver: en.sortOver,
    sortDrop: en.sortDrop,
    sortCancel: en.sortCancel,
    sortMove: en.sortMove,
    sortStartIn: en.sortStartIn,
    sortOverIn: en.sortOverIn,
    sortDropIn: en.sortDropIn,
    sortCancelIn: en.sortCancelIn,
    sortMoveIn: en.sortMoveIn,
    sortInstructions: en.sortInstructions,
    sortHandle: en.sortHandle,
  })
  const lang = () => t.lang
  const base = computed<Strings>(() => {
    const local = grouped.value
    return {
      start: t.raw(local ? 'sortStartIn' : 'sortStart'),
      over: t.raw(local ? 'sortOverIn' : 'sortOver'),
      drop: t.raw(local ? 'sortDropIn' : 'sortDrop'),
      cancel: t.raw(local ? 'sortCancelIn' : 'sortCancel'),
      move: t.raw(local ? 'sortMoveIn' : 'sortMove'),
      instructions: t.raw('sortInstructions'),
      handle: t.raw('sortHandle'),
    }
  })
  const parsed = computed(() => parseStrings(props.announcements, lang(), base.value))
  const strings = computed(() => parsed.value.strings)

  /** The order before any change: form reset brings it back. Kept on the host across mounts. */
  let initial: Element[] = defaults.get(host) ?? items.value.slice()
  if (!defaults.has(host) && initial.length) defaults.set(host, initial)
  /** A drag is running in this list's group: form value and move buttons wait for it to settle. */
  const dragging = shallowRef(false)

  /* ================================================================ functions */

  /** Reads the items from the DOM; keeps the same array when nothing changed. */
  function readItems() {
    const next = itemsOf(list.value)
    const same = next.length === items.value.length && next.every((item, i) => item === items.value[i])
    if (!same) items.value = next
  }

  const isValidSelector = (selector: string) => {
    try {
      document.createDocumentFragment().querySelector(selector)
      return true
    } catch {
      return false
    }
  }

  const handleOf = (item: Element) => {
    const selector = handleSelector.value
    return isValidSelector(selector) ? item.querySelector(selector) : null
  }

  /** The strings with the values filled in; `{list}` names `where`, else the list the item is in. */
  const message = (
    template: string,
    item: Element | undefined,
    fallbackName: string,
    position: number,
    total: number,
    where = item ? handleOfItem(item) : undefined,
  ) => {
    return fill(
      template,
      { item: item ? itemName(item) || fallbackName : fallbackName, position, total, list: where ? listName(where.host, where.list()) : '' },
      lang(),
    )
  }

  /**
   * Announcements for the drag controller, positions 1-based. The controller speaks them through the
   * shared live region (`useLiveRegion`, which follows focus into a modal dialog), builds `over` once
   * the item has moved, and counts a canceled item back in the list it came from.
   */
  const announcements = computed<SortableAnnouncements>(() => {
    const text = strings.value
    const speak =
      (template: string, where: 'sourceList' | 'targetList' = 'targetList') =>
      (name: string, position: number, total: number, context: { item: Element; sourceList: Element; targetList: Element }) =>
        message(template, context.item, name, position, total, byList.get(context[where]))
    return {
      start: speak(text.start),
      over: speak(text.over),
      drop: speak(text.drop),
      cancel: speak(text.cancel, 'sourceList'),
    }
  })

  /** Form value: one entry per item under `name`, in order. The ordered values are the restore state. */
  function updateFormValue() {
    const values = items.value.map(valueOf)
    const name = props.name
    if (import.meta.env.DEV && name && items.value.some((item) => !item.hasAttribute('data-value'))) {
      warnOnce('items need data-value to take part in the form value: <li data-value="…">')
    }
    if (!name) {
      setFormValue(null, values)
      return
    }
    const data = new FormData()
    for (const item of items.value) if (item.hasAttribute('data-value')) data.append(name, valueOf(item))
    setFormValue(data, values)
  }

  /** Handles without a name get "Move {item}", so the button says what it moves. */
  function nameHandles() {
    if (import.meta.env.DEV && list.value?.matches('ul, ol') && items.value.some((item) => !handleOf(item))) {
      warnOnce(
        'items without a handle drag as a whole and become buttons, which a <ul> or <ol> cannot hold: add a <button data-part="handle"> to each item, or hold the items in a <div data-part="items">',
      )
    }
    for (const item of items.value) {
      const handle = handleOf(item)
      if (!handle) continue
      const written = namedHandles.get(handle)
      // A name someone else gave the handle since (the author, a framework) is theirs to keep.
      if (written !== undefined && handle.getAttribute('aria-label') !== written) {
        namedHandles.delete(handle)
        continue
      }
      if (written === undefined && !isUnnamed(handle)) continue
      const label = fill(strings.value.handle, { item: itemName(item) }, lang())
      namedHandles.set(handle, label)
      if (handle.getAttribute('aria-label') !== label) handle.setAttribute('aria-label', label)
    }
  }

  /** Move buttons aimed at this list: `commandfor` with its id, or `commandForElement`. */
  function moveButtons() {
    const root = host.getRootNode() as Document | ShadowRoot // explicit: querySelectorAll exists on both roots
    const id = host.id
    return [...root.querySelectorAll<HTMLButtonElement>('button[command="--move"]')].filter(
      (button) =>
        (id !== '' && button.getAttribute('commandfor') === id) ||
        (button as HTMLButtonElement & { commandForElement?: Element | null }).commandForElement === host,
    )
  }

  type Target = { handle: ListHandle; index: number }

  /**
   * Where a `--move` would put `item`, from `data-to` and `data-list`; undefined when it can't move.
   * Misconfigurations are reported only when a button is pressed (`report`): while the page loads,
   * a list a button names may not have arrived yet.
   */
  function destination(item: Element, source: Element | null | undefined, report = false): Target | undefined {
    const complain = (text: string) => {
      if (import.meta.env.DEV && report) warnOnce(text)
    }
    const self = byHost.get(host)
    if (!self) return undefined
    const from = items.value.indexOf(item)
    if (from < 0) return undefined
    const to = source?.getAttribute('data-to')?.trim().toLowerCase() || (source?.hasAttribute('data-list') ? 'end' : 'down')
    const listId = source?.getAttribute('data-list')?.trim()
    let target = self
    if (to === 'previous-list' || to === 'next-list') {
      // The neighbouring list of the group, in document order; the item lands at its end.
      const members = membersOf(groupKey.value)
        .filter((member) => member.list())
        .sort((a, b) => (a.host.compareDocumentPosition(b.host) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
      const neighbour = grouped.value ? members[members.indexOf(self) + (to === 'next-list' ? 1 : -1)] : undefined
      if (!neighbour) return undefined
      return { handle: neighbour, index: itemsOf(neighbour.list()).filter((el) => el !== item).length }
    }
    if (listId) {
      const root = host.getRootNode() as Document | ShadowRoot // explicit: getElementById exists on both roots
      const other = root.getElementById?.(listId)
      const handle = other ? byHost.get(other) : undefined
      if (!handle) {
        complain(`--move: data-list="${listId}" is not a <sortable-list> on this page`)
        return undefined
      }
      if (handle !== self && (!grouped.value || handle.group() !== groupKey.value)) {
        complain(`--move: data-list="${listId}" is not in the same group, so it can't take items from this list`)
        return undefined
      }
      target = handle
    }
    const count = itemsOf(target.list()).filter((el) => el !== item).length
    let index: number
    if (to === 'start' || to === 'first') index = 0
    else if (to === 'end' || to === 'last') index = count
    else if (to === 'up' || to === 'previous' || to === 'prev') index = target === self ? from - 1 : 0
    else if (to === 'down' || to === 'next') index = target === self ? from + 1 : count
    else if (/^\d+$/.test(to)) index = Number(to)
    else {
      complain(`--move: data-to="${to}" is not up, down, start, end, previous-list, next-list or an index from 0`)
      return undefined
    }
    index = Math.max(0, Math.min(index, count))
    if (target === self && index === from) return undefined
    return { handle: target, index }
  }

  /** The item a move button is about: `data-value`, else the item the button sits in. */
  function itemFor(source: Element | null | undefined) {
    const value = source?.getAttribute('data-value')
    if (value !== null && value !== undefined) return items.value.find((item) => valueOf(item) === value)
    const holder = source ? items.value.find((item) => item.contains(source)) : undefined
    return holder
  }

  /** Whether this list can run the move a button asks for. */
  function canMove(source: Element | null | undefined) {
    const item = itemFor(source)
    return !disabled.value && !!item && !!destination(item, source)
  }

  /** The list of the group that holds the item a button is about (a card's buttons travel with it). */
  const ownerOf = (source: Element | null | undefined) => membersOf(groupKey.value).find((member) => member.owns(source))

  /** Move buttons that would do nothing are aria-disabled (and keep focus), like the carousel's arrows. */
  function syncMoveButtons() {
    for (const button of moveButtons()) {
      const blocked = !ownerOf(button)?.canMove(button)
      if (blocked) button.setAttribute('aria-disabled', 'true')
      else button.removeAttribute('aria-disabled')
    }
  }

  /** Lands a move from a button or a script: asks every list, moves the node (dom mode), reports. */
  function move(item: Element, target: Target) {
    const self = byHost.get(host)
    const toList = target.handle.list()
    if (!self || !toList) return false
    const from = items.value.indexOf(item)
    const own = items.value.filter((el) => el !== item)
    const changes: Change[] = []
    if (target.handle === self) {
      const order = own.slice()
      order.splice(target.index, 0, item)
      changes.push({ handle: self, order })
    } else {
      const theirs = itemsOf(toList).filter((el) => el !== item)
      theirs.splice(target.index, 0, item)
      changes.push({ handle: self, order: own }, { handle: target.handle, order: theirs })
    }
    const detail: Move = { item, from, to: target.index, fromHandle: self, toHandle: target.handle, reason: 'command', changes }
    const focused = document.activeElement
    const moveNodes = self.mode() === 'dom' && target.handle.mode() === 'dom'
    const landed = commit(
      detail,
      () => {
        if (!moveNodes) return
        const affected = new Set([...items.value, ...itemsOf(toList)])
        flip(affected, () => place(toList, item, target.index), !reduced.value && !keyboardInitiated())
        // Without moveBefore() the move drops focus: give it back to the button that was pressed.
        if (focused instanceof HTMLElement && focused !== document.activeElement && item.contains(focused)) focused.focus()
        item.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
      },
      () => {},
    )
    if (!landed) return false
    const total = changes.find((change) => change.handle === target.handle)?.order.length ?? 0
    const text = fill(
      strings.value.move,
      { item: itemName(item), position: target.index + 1, total, list: listName(target.handle.host, toList) },
      lang(),
    )
    announce(text)
    return true
  }

  /**
   * Before a drop lands (and before its animation), each list whose order would change is asked with
   * `beforereorder`, the list the item leaves first. A refusal makes the drop a cancel: the item flies
   * back to where it came from.
   */
  function beforeReorder(report: SortableReorder) {
    const self = byHost.get(host)
    const fromHandle = byList.get(report.source)
    const toHandle = byList.get(report.target)
    if (!self || !fromHandle || !toHandle) return true
    const detail: ReorderDetail = {
      item: report.item,
      value: valueOf(report.item),
      from: report.from,
      to: report.to,
      fromList: fromHandle.host,
      toList: toHandle.host,
      order: report.order.map(valueOf),
      items: report.order,
      reason: 'drag',
    }
    return self.emit('beforereorder', detail)
  }

  /** A drop the drag controller reported: every list of the move reports, then one commit lands it. */
  function onReorder(report: SortableReorder) {
    const self = byHost.get(host)
    if (!self) return
    collectDrop(report.item, self, report.order, (reports) => {
      const fromHandle = byList.get(report.source)
      const toHandle = byList.get(report.target)
      if (!fromHandle || !toHandle) return
      const changes = [...reports].map(([handle, order]) => ({ handle, order }))
      // The list the item leaves reports first.
      changes.sort((a, b) => Number(b.handle === fromHandle) - Number(a.handle === fromHandle))
      const detail: Move = { item: report.item, from: report.from, to: report.to, fromHandle, toHandle, reason: 'drag', changes }
      // Every list agreed before the drop (beforeReorder).
      commit(detail, () => {}, () => {}, true)
    })
  }

  /** Everything that follows the order: form value, handle names, move buttons, the empty state. */
  function sync() {
    updateFormValue()
    nameHandles()
    syncMoveButtons()
    state('empty', items.value.length === 0)
  }

  /** Drag states for every list of the group: `dragging` on all of them, `over` where the item is now. */
  function refreshGroup() {
    for (const member of membersOf(groupKey.value)) member.refresh()
  }

  function refresh() {
    const dragged = draggedIn(groupKey.value)
    const active = dragged !== undefined
    // A drag picked up with the keyboard moves without animation (DESIGN.md): the skin reads `instant`.
    if (active && !dragging.value) state('instant', keyboardInitiated())
    if (!active) state('instant', false)
    state('dragging', active)
    state('over', dragged?.handle.host === host)
    if (dragging.value !== active) dragging.value = active
  }

  /* ================================================================ watchers and listeners */

  // The list can arrive late (a framework renders it after the element) or be replaced.
  const hostObserver = new MutationObserver(() => {
    const next = findList()
    if (next !== list.value) list.value = next
  })
  hostObserver.observe(host, { childList: true, subtree: true })

  // Items follow the list's children; the drag marker on an item drives the drag states.
  watch(
    list,
    (el, previous, onCleanup) => {
      if (previous) byList.delete(previous)
      if (import.meta.env.DEV && !el) {
        warnOnce('needs a list to sort: put a <ul> or <ol> inside, or mark the container with data-part="items"')
      }
      if (!el) {
        items.value = []
        return
      }
      const handle = byHost.get(host)
      if (handle) byList.set(el, handle)
      readItems()
      const observer = new MutationObserver((records) => {
        if (records.some((record) => record.attributeName === 'data-dnd-dragging')) refreshGroup()
        // Mid-drag the library moves nodes and inserts a placeholder: the order counts once it settles.
        if (!dragging.value) readItems()
        else if (records.some((record) => record.type === 'childList')) refreshGroup()
      })
      observer.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-dnd-dragging'] })
      onCleanup(() => {
        observer.disconnect()
        byList.delete(el)
      })
    },
    { immediate: true },
  )

  // One registry entry per mounted list, re-registered when the group changes.
  watch(
    groupKey,
    (key, _, onCleanup) => {
      const handle: ListHandle = {
        host,
        list: () => list.value,
        mode: () => mode.value,
        group: () => key,
        emit: (type, detail: ReorderDetail) => dispatch(type, { detail, cancelable: type === 'beforereorder' }),
        refresh,
        settled: () => {
          readItems()
          sync()
        },
        buttons: syncMoveButtons,
        owns: (source) => !!itemFor(source),
        canMove,
        initial: () => initial,
        changed: () => {
          // The value changes in the DOM only in `dom` mode; in `event` mode it follows the framework's render.
          if (mode.value !== 'dom') return
          dispatch('input', { event: new Event('input', { bubbles: true, composed: true }) })
          dispatch('change', { event: new Event('change', { bubbles: true }) })
        },
        run: (source) => {
          const item = itemFor(source)
          const target = item ? destination(item, source, true) : undefined
          if (item && target && !disabled.value) move(item, target)
        },
      }
      const unregister = register(handle)
      if (list.value) byList.set(list.value, handle)
      refreshGroup()
      onCleanup(() => {
        unregister()
        if (list.value && byList.get(list.value) === handle) byList.delete(list.value)
        refreshGroup()
      })
    },
    { immediate: true },
  )

  // The drag controller follows the list, its group, mode, handle and strings without starting over.
  if (import.meta.env.DEV) {
    watch(handleSelector, (selector) => isValidSelector(selector) || warnOnce(`handle="${selector}" is not a valid selector`), { immediate: true })
  }
  useSortable(list, {
    items: () => items.value,
    handle: () => (isValidSelector(handleSelector.value) ? handleSelector.value : undefined),
    group: () => (grouped.value ? groupKey.value : undefined),
    mode: () => mode.value,
    disabled: () => disabled.value,
    onBeforeReorder: beforeReorder,
    onReorder,
    announcements: () => announcements.value,
    instructions: () => strings.value.instructions,
  })

  if (import.meta.env.DEV) {
    watch(
      () => parsed.value.error,
      (error) => error && warnOnce(`${error}; the English strings apply`),
      { immediate: true },
    )
  }

  // Form value, handle names and move buttons follow the settled order.
  watch([items, () => props.name, strings], sync, { immediate: true })

  watch(dragging, (active) => {
    if (active) return
    readItems()
    updateFormValue()
    syncMoveButtons()
  })

  watch(disabled, (off) => {
    state('disabled', off)
    syncMoveButtons()
  }, { immediate: true })

  // A disabled fieldset ancestor, reported to the element class by formDisabledCallback.
  const fieldsetWatch = watchFieldsetDisabled(host, (value) => (fieldset.value = value))
  fieldset.value = fieldsetWatch.initial || host.matches(':disabled')

  // Move buttons: `--move` with data-value (or from inside an item) and data-to / data-list.
  // Any list of the group takes the command; the list that holds the item runs it.
  onCommand('--move', (event) => {
    const source = event.source
    const owner = ownerOf(source)
    if (!owner) {
      if (import.meta.env.DEV) warnOnce('--move needs data-value="…" naming an item, or a button inside the item')
      return
    }
    if (source?.getAttribute('aria-disabled') === 'true') return
    owner.run(source)
  })

  // Form reset puts the first order back; restoring a page's form state reorders by the saved values.
  // In `event` mode the framework owns the DOM: it handles the form's own `reset` event.
  onFormReset(() => {
    const el = list.value
    if (!el || mode.value === 'event') return
    // A form resets its lists one after another, in one task: read the DOM, which an earlier list
    // may just have changed, not the items from before the reset.
    readItems()
    const self = byHost.get(host)
    const others = membersOf(groupKey.value).filter((member) => member !== self)
    const kept = initial.filter((item) => item.isConnected && (item.parentElement === el || handleOfItem(item)?.group() === groupKey.value))
    // Items that came from another list of the group go back with that list's reset, not here.
    const added = items.value.filter((item) => !initial.includes(item) && !others.some((member) => member.initial().includes(item)))
    arrange(el, [...kept, ...added])
    readItems()
  })

  onFormStateRestore((saved) => {
    const el = list.value
    if (!el || mode.value === 'event' || !Array.isArray(saved)) return
    const pool = items.value.slice()
    const order: Element[] = []
    for (const value of saved) {
      const index = pool.findIndex((item) => valueOf(item) === value)
      if (index >= 0) order.push(...pool.splice(index, 1))
    }
    arrange(el, [...order, ...pool])
    readItems()
  })

  // Frameworks sometimes render items after the element mounts: the first settled order counts as initial.
  if (initial.length === 0) {
    const stop = watch(items, (next) => {
      if (!next.length) return
      initial = next.slice()
      defaults.set(host, initial)
      stop()
    })
  }

  onScopeDispose(() => {
    hostObserver.disconnect()
    fieldsetWatch.stop()
    state('dragging', false)
    state('over', false)
    state('instant', false)
  })
}
