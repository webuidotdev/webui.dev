// The `focusgroup` attribute for engines without it: arrow keys move focus between the items of a
// composite widget, and the whole widget is one Tab stop that remembers where you were.
//
//   <div focusgroup="toolbar">…buttons…</div>
//   <div focusgroup="tablist">…<button focusgroupstart>…</div>
//
// Follows the Open UI scoped focusgroup explainer (2026-07): behaviors toolbar, tablist,
// radiogroup, listbox, menu and menubar with their default axes and wrapping, the modifiers
// inline, block, wrap, nowrap and nomemory, `focusgroup="none"` to opt a subtree out, the
// `focusgroupstart` entry item, and role inference for generic containers and items. webui.dev/
// polyfills loads it only where the engine lacks the attribute; it goes away once engines ship it.
// Light DOM only: items inside shadow roots are not reached.

type Behavior = 'toolbar' | 'tablist' | 'radiogroup' | 'listbox' | 'menu' | 'menubar'
type Axis = 'inline' | 'block' | 'both'

export interface Focusgroup {
  behavior: Behavior
  axis: Axis
  wrap: boolean
  memory: boolean
}

/** Each behavior's default axis and wrapping. */
const BEHAVIORS: Record<Behavior, [Axis, boolean]> = {
  toolbar: ['inline', false],
  tablist: ['inline', true],
  menubar: ['inline', true],
  menu: ['block', true],
  listbox: ['block', false],
  radiogroup: ['both', true],
}

/** Roles given to generic items when the container's role was inferred too. */
const ITEM_ROLES: Partial<Record<Behavior, string>> = { tablist: 'tab', radiogroup: 'radio', listbox: 'option', menu: 'menuitem', menubar: 'menuitem' }

const FOCUSABLE =
  'a[href], area[href], button, input:not([type="hidden"]), select, textarea, iframe, summary, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"]), [tabindex]'

/** Parses the attribute: a group, `none` (opted out), or null when no behavior token is given. */
export function parseFocusgroup(value: string | null): Focusgroup | 'none' | null {
  if (value === null) return null
  const tokens = value.trim().toLowerCase().split(/\s+/)
  if (tokens.length === 1 && tokens[0] === 'none') return 'none'
  const behavior = tokens.find((token): token is Behavior => token in BEHAVIORS)
  if (!behavior) return null
  let [axis, wrap] = BEHAVIORS[behavior]
  // Contradictory pairs (inline with block, wrap with nowrap) are author errors: neither applies.
  const inline = tokens.includes('inline')
  const block = tokens.includes('block')
  if (inline !== block) axis = inline ? 'inline' : 'block'
  const wraps = tokens.includes('wrap')
  const nowrap = tokens.includes('nowrap')
  if (wraps !== nowrap) wrap = wraps
  return { behavior, axis, wrap, memory: !tokens.includes('nomemory') }
}

/* ---------------------------------------------------------------- state */

/** Authored tabindex values of the items whose tabindex the polyfill manages. */
const authoredTabIndex = new WeakMap<HTMLElement, string | null>()
/** Roles the polyfill wrote, so they can be removed again. */
const inferredRoles = new WeakSet<Element>()
/** The last focused item of each group with memory. */
const remembered = new WeakMap<Element, HTMLElement>()
/** Items each container manages, to restore the ones that leave. */
const managed = new Map<Element, Set<HTMLElement>>()

const groupOf = (container: Element) => parseFocusgroup(container.getAttribute('focusgroup'))

function authoredNegative(item: HTMLElement) {
  const value = authoredTabIndex.has(item) ? authoredTabIndex.get(item) : item.getAttribute('tabindex')
  return value !== null && value !== undefined && Number(value) < 0
}

/** The focusable items of a group: not disabled, hidden or inert, and not in a nested group or a `none` subtree. */
export function itemsOf(container: Element): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (item) =>
      item.closest('[focusgroup]') === container &&
      !item.matches(':disabled') &&
      !item.closest('[inert]') &&
      item.checkVisibility() &&
      !authoredNegative(item),
  )
}

function setTabIndex(item: HTMLElement, value: 0 | -1) {
  if (!authoredTabIndex.has(item)) authoredTabIndex.set(item, item.getAttribute('tabindex'))
  if (item.getAttribute('tabindex') !== String(value)) item.setAttribute('tabindex', String(value))
}

function restore(item: HTMLElement) {
  if (!authoredTabIndex.has(item)) return
  const value = authoredTabIndex.get(item)
  authoredTabIndex.delete(item)
  if (value === null || value === undefined) item.removeAttribute('tabindex')
  else item.setAttribute('tabindex', value)
  if (inferredRoles.has(item)) {
    item.removeAttribute('role')
    inferredRoles.delete(item)
  }
}

const generic = (element: Element) => element.localName === 'div' || element.localName === 'span'

function inferRoles(container: Element, group: Focusgroup, items: HTMLElement[]) {
  if (!container.hasAttribute('role') && generic(container)) {
    container.setAttribute('role', group.behavior)
    inferredRoles.add(container)
  }
  const role = ITEM_ROLES[group.behavior]
  if (!role || !inferredRoles.has(container)) return
  for (const item of items) {
    if (item.hasAttribute('role') || !(generic(item) || item.localName === 'button')) continue
    item.setAttribute('role', role)
    inferredRoles.add(item)
  }
}

/** The item Tab enters on: the focused one, the remembered one, the focusgroupstart one, else the first. */
function entryOf(container: Element, group: Focusgroup, items: HTMLElement[]) {
  const active = document.activeElement
  if (active instanceof HTMLElement && items.includes(active)) return active
  const memory = group.memory ? remembered.get(container) : undefined
  if (memory && items.includes(memory)) return memory
  return items.find((item) => item.hasAttribute('focusgroupstart')) ?? items[0]
}

function update(container: Element) {
  const group = container.isConnected ? groupOf(container) : null
  const previous = managed.get(container) ?? new Set<HTMLElement>()
  if (!group || group === 'none') {
    for (const item of previous) restore(item)
    managed.delete(container)
    if (inferredRoles.has(container)) {
      container.removeAttribute('role')
      inferredRoles.delete(container)
    }
    return
  }
  const items = itemsOf(container)
  inferRoles(container, group, items)
  const entry = entryOf(container, group, items)
  for (const item of items) setTabIndex(item, item === entry ? 0 : -1)
  for (const item of previous) if (!items.includes(item)) restore(item)
  managed.set(container, new Set(items))
}

/* ---------------------------------------------------------------- input */

const TEXT_INPUTS = new Set(['checkbox', 'button', 'submit', 'reset', 'image', 'color', 'file'])

/** Controls that use arrow keys themselves: Tab is the way out of them. */
function consumesArrows(target: Element) {
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true
  if (target instanceof HTMLInputElement) return !TEXT_INPUTS.has(target.type)
  return target instanceof HTMLElement && target.isContentEditable
}

function onKeydown(event: KeyboardEvent) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return
  const target = event.target
  if (!(target instanceof HTMLElement)) return
  const container = target.closest('[focusgroup]')
  const group = container && groupOf(container)
  if (!container || !group || group === 'none' || consumesArrows(target)) return
  const items = itemsOf(container)
  const index = items.indexOf(target)
  if (index < 0) return
  const rtl = getComputedStyle(container).direction === 'rtl'
  const inline = group.axis !== 'block'
  const block = group.axis !== 'inline'
  let next: HTMLElement | undefined
  let step = 0
  switch (event.key) {
    case 'ArrowRight':
      if (inline) step = rtl ? -1 : 1
      break
    case 'ArrowLeft':
      if (inline) step = rtl ? 1 : -1
      break
    case 'ArrowDown':
      if (block) step = 1
      break
    case 'ArrowUp':
      if (block) step = -1
      break
    case 'Home':
      next = items[0]
      break
    case 'End':
      next = items.at(-1)
      break
    default:
      return
  }
  if (step) {
    let position = index + step
    if (position < 0 || position >= items.length) {
      if (!group.wrap) return
      position = (position + items.length) % items.length
    }
    next = items[position]
  }
  if (!next || next === target) return
  event.preventDefault()
  next.focus()
}

function onFocusin(event: FocusEvent) {
  const target = event.target
  if (!(target instanceof HTMLElement)) return
  const container = target.closest('[focusgroup]')
  if (!container || !managed.get(container)?.has(target)) return
  const group = groupOf(container)
  if (group && group !== 'none' && group.memory) remembered.set(container, target)
  for (const item of managed.get(container)!) setTabIndex(item, item === target ? 0 : -1)
}

function onFocusout(event: FocusEvent) {
  const target = event.target
  if (!(target instanceof HTMLElement)) return
  const container = target.closest('[focusgroup]')
  if (!container || !managed.has(container) || container.contains(event.relatedTarget as Node | null)) return
  // Leaving the group: without memory the entry goes back to the start.
  queueMicrotask(() => update(container))
}

/* ---------------------------------------------------------------- install */

let installed: (() => void) | undefined

/** Starts the polyfill for the document. Returns a function that stops it and restores the DOM. */
export function applyFocusgroup(): () => void {
  if (installed) return installed
  let queued = false
  const refresh = () => {
    queued = false
    const containers = new Set([...document.querySelectorAll('[focusgroup]'), ...managed.keys()])
    for (const container of containers) update(container)
  }
  const schedule = () => {
    if (queued) return
    queued = true
    queueMicrotask(refresh)
  }
  const observer = new MutationObserver(schedule)
  observer.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['focusgroup', 'focusgroupstart', 'disabled', 'hidden', 'inert'],
  })
  document.addEventListener('keydown', onKeydown)
  document.addEventListener('focusin', onFocusin)
  document.addEventListener('focusout', onFocusout)
  refresh()
  installed = () => {
    observer.disconnect()
    document.removeEventListener('keydown', onKeydown)
    document.removeEventListener('focusin', onFocusin)
    document.removeEventListener('focusout', onFocusout)
    for (const container of managed.keys()) {
      for (const item of managed.get(container) ?? []) restore(item)
      if (inferredRoles.has(container)) container.removeAttribute('role')
      managed.delete(container)
    }
    installed = undefined
  }
  return installed
}
