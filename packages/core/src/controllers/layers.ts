/**
 * The stack of open dismissable layers: popovers, menus, listboxes, sheets.
 *
 * Escape (or any close request) and outside presses only ever reach the topmost layer that handles them,
 * so nested overlays close one at a time. One set of document listeners serves every layer, and it
 * exists only while a layer is open. `useDismiss` registers layers; other code may read the stack.
 *
 * Native top-layer elements the stack doesn't know (an auto popover, a select picker, a modal
 * dialog) count too: the opening order of popovers and dialogs is recorded, so Escape that belongs
 * to a native layer opened above the topmost registered one is left to it (never canceled), and
 * presses inside an open native layer are never outside presses.
 */

/** Why a layer is being dismissed. */
export type DismissReason = 'escape' | 'outside' | 'focus'

/** One open layer. Its methods read the owner's options at event time, so options stay reactive. */
export interface DismissLayer {
  /** The layer root. Presses and focus inside it, or inside any layer above it, count as inside. */
  readonly el: Element
  /** Whether Escape and close requests dismiss this layer right now. */
  escape(): boolean
  /** Whether the layer currently receives close requests through its own `CloseWatcher`. */
  watchesClose(): boolean
  /** Whether presses outside dismiss this layer right now. */
  outside(): boolean
  /** Whether `node` counts as inside although it is not a descendant (ignored nodes, invokers). */
  ignores(node: Element): boolean
  /** Asks the owner to dismiss the layer. */
  dismiss(reason: DismissReason, event: Event): void
}

type Invoker = Element & {
  commandForElement?: Element | null
  popoverTargetElement?: Element | null
  interestForElement?: Element | null
}

// explicit: the stack starts empty
const stack: DismissLayer[] = []
/** Opening order of registered layers and of native popovers and dialogs, from one sequence. */
const order = new WeakMap<object, number>()
let sequence = 0
let tracking = false
/** Touch presses that started outside the topmost layer, waiting for the finger to lift. */
const pendingTouches = new Map<number, DismissLayer>()
// explicit: document listeners exist only while a layer is open
let listeners: AbortController | undefined
let closeRequestHandled = false

/** The open layers, from bottom to top. Read-only. */
// explicit: a read-only view of the stack
export const openLayers: readonly DismissLayer[] = stack

/** Adds a layer on top of the stack. Returns a function that removes it. */
export function addLayer(layer: DismissLayer): () => void {
  stack.push(layer)
  track()
  order.set(layer, ++sequence)
  listen()
  return () => {
    const index = stack.indexOf(layer)
    if (index >= 0) stack.splice(index, 1)
    for (const [pointer, pending] of pendingTouches) if (pending === layer) pendingTouches.delete(pointer)
    listen()
  }
}

/** The topmost layer, or the topmost one that `accepts`. */
export function topLayer(accepts?: (layer: DismissLayer) => boolean): DismissLayer | undefined {
  return stack.findLast((layer) => !accepts || accepts(layer))
}

/**
 * Whether `path` touches `layer`, a layer above it, or a node the layer ignores.
 * `path` is an event's `composedPath()` or a node's ancestors (see `composedAncestors`).
 */
export function isInsideLayer(layer: DismissLayer, path: Iterable<EventTarget>): boolean {
  const index = stack.indexOf(layer)
  const above = index < 0 ? [layer] : stack.slice(index)
  for (const node of path) {
    if (!(node instanceof Element)) continue
    if (above.some((open) => open.el === node) || layer.ignores(node)) return true
  }
  return false
}

/**
 * Dismisses the topmost layer that handles Escape, at most once per close request.
 *
 * Close watchers created without user activation share a group, and one close request closes the whole
 * group. Every watcher of ours funnels into this function, so a request still dismisses a single layer.
 */
export function handleCloseRequest(event: Event): boolean {
  if (closeRequestHandled) return false
  const top = topLayer((layer) => layer.escape())
  if (!top || nativeLayerAbove(top, 'escape')) return false
  closeRequestHandled = true
  // Every watcher of one request closes within the same task.
  setTimeout(() => (closeRequestHandled = false))
  top.dismiss('escape', event)
  return true
}

/** Whether `node` is an invoker of `target` (`commandfor`, `popovertarget` or `interestfor`). */
export function invokes(node: Element, target: Element): boolean {
  const invoker = node as Invoker
  return (
    invoker.commandForElement === target ||
    invoker.popoverTargetElement === target ||
    invoker.interestForElement === target
  )
}

/** `node` and its ancestors, crossing shadow roots to their hosts. */
export function composedAncestors(node: Node): Node[] {
  const path = [node]
  for (let current = parentOf(node); current; current = parentOf(current)) path.push(current)
  return path
}

function parentOf(node: Node) {
  return node.parentNode ?? (node instanceof ShadowRoot ? node.host : null)
}

/* ---------------------------------------------------------------- native layers */

function matchesSafe(element: Element, selector: string) {
  try {
    return element.matches(selector)
  } catch {
    return false
  }
}

/** Whether `element` is an open native top-layer element: a shown popover, a modal dialog, an open select picker. */
function isOpenNative(element: Element) {
  if (element instanceof HTMLSelectElement) return matchesSafe(element, ':open')
  if (element instanceof HTMLDialogElement && !element.hasAttribute('popover')) return matchesSafe(element, ':modal')
  return element.hasAttribute('popover') && matchesSafe(element, ':popover-open')
}

/** Whether an open native layer closes on Escape by itself: auto and hint popovers, pickers, modal dialogs without `closedby="none"`. */
function closesOnEscape(element: Element) {
  if (element instanceof HTMLSelectElement) return true
  if (element instanceof HTMLDialogElement && !element.hasAttribute('popover')) {
    return (element.getAttribute('closedby') ?? '').toLowerCase() !== 'none'
  }
  return (element.getAttribute('popover') ?? '').toLowerCase() !== 'manual'
}

/** The native element a registered layer lives on, or in, so it never counts as above itself. */
const ownedBy = (layer: DismissLayer, element: Element) => element === layer.el || element.contains(layer.el) || stack.some((open) => open.el === element)

function note(event: Event) {
  const target = event.target
  if (!(target instanceof Element)) return
  const { newState } = event as ToggleEvent
  if (newState === 'open') {
    // beforetoggle comes first, in the order of the calls; toggle only fills in a missed one.
    if (event.type === 'beforetoggle' || !order.has(target)) order.set(target, ++sequence)
  } else if (event.type === 'toggle' && newState === 'closed' && !isOpenNative(target)) order.delete(target)
}

/** Records the opening order of popovers and dialogs from the first registered layer on. */
function track() {
  if (tracking || typeof document === 'undefined') return
  tracking = true
  document.addEventListener('beforetoggle', note, { capture: true })
  document.addEventListener('toggle', note, { capture: true })
  // Engines without dialog toggle events: the `open` attribute says when a dialog opened.
  new MutationObserver((records) => {
    for (const { target } of records) {
      if (!(target instanceof HTMLDialogElement)) continue
      if (!target.open) order.delete(target)
      else if (!order.has(target)) order.set(target, ++sequence)
    }
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ['open'] })
}

/**
 * Where `element` is in the top layer's opening order (higher opened later), `0` when unknown
 * (opened before tracking started). Tracking starts with the first call.
 */
export function stackingOrder(element: Element): number {
  track()
  return order.get(element) ?? 0
}

/**
 * Whether `path` passes through an open native layer that isn't `layer` itself or around it. For
 * `escape`, only layers that close on Escape themselves count. For `press`, only layers above it
 * (opened after it, inside it, or a picker): a long-lived manual popover opened earlier (a toast
 * region) is still outside.
 */
function inNativeLayer(layer: DismissLayer, path: Iterable<EventTarget>, use: 'escape' | 'press') {
  const mine = order.get(layer) ?? 0
  for (const node of path) {
    if (!(node instanceof Element) || !isOpenNative(node) || ownedBy(layer, node)) continue
    // Escape inside a layer that closes on Escape is that layer's; one that doesn't passes it on.
    if (use === 'escape' ? closesOnEscape(node) : node instanceof HTMLSelectElement || (order.get(node) ?? 0) > mine || layer.el.contains(node)) return true
  }
  return false
}

/**
 * Whether a native layer the stack doesn't know sits above `layer`: opened after it, or inside it.
 * For `escape`, only layers that close on Escape by themselves count.
 */
export function nativeLayerAbove(layer: DismissLayer, use: 'escape' | 'press' = 'escape'): boolean {
  if (typeof document === 'undefined') return false
  const mine = order.get(layer) ?? 0
  for (const element of document.querySelectorAll('dialog[open], [popover], select')) {
    if (ownedBy(layer, element) || !isOpenNative(element)) continue
    if (use === 'escape' && !closesOnEscape(element)) continue
    if ((order.get(element) ?? 0) > mine || layer.el.contains(element)) return true
  }
  return false
}

function listen() {
  if (stack.length && !listeners) {
    listeners = new AbortController()
    const { signal } = listeners
    document.addEventListener('keydown', onKeydown, { signal })
    document.addEventListener('pointerdown', onPointerdown, { capture: true, signal })
    document.addEventListener('pointerup', onPointerEnd, { capture: true, signal })
    document.addEventListener('pointercancel', onPointerEnd, { capture: true, signal })
  } else if (!stack.length && listeners) {
    listeners.abort()
    listeners = undefined
    pendingTouches.clear()
  }
}

/** The Escape fallback for layers without a `CloseWatcher` (Safari, older engines, or opted out). */
function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
  const top = topLayer((layer) => layer.escape())
  // A watching layer gets this key as a close request instead.
  if (!top || top.watchesClose()) return
  // The key belongs to a native layer above (a picker, a popover, a modal dialog): its own close
  // request must not be canceled, and nothing below it closes.
  if (inNativeLayer(top, event.composedPath(), 'escape') || nativeLayerAbove(top, 'escape')) return
  // Consumed even if the owner keeps the layer open: layers below must not react to the same key.
  event.preventDefault()
  top.dismiss('escape', event)
}

function onPointerdown(event: PointerEvent) {
  const top = topLayer((layer) => layer.outside())
  if (!top) return
  const path = event.composedPath()
  // Presses inside a native layer (a picker or a popover opened over this one) are not outside.
  if (isInsideLayer(top, path) || inNativeLayer(top, path, 'press')) return
  // Touch waits for the finger to lift, so scrolling the page does not dismiss.
  if (event.pointerType === 'touch') pendingTouches.set(event.pointerId, top)
  else top.dismiss('outside', event)
}

function onPointerEnd(event: PointerEvent) {
  const layer = pendingTouches.get(event.pointerId)
  if (!layer) return
  pendingTouches.delete(event.pointerId)
  // `pointercancel` means the browser took over the touch (scroll, zoom): not a tap.
  if (event.type === 'pointerup' && layer === topLayer((open) => open.outside())) layer.dismiss('outside', event)
}
