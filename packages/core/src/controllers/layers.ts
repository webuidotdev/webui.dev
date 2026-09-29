/**
 * The stack of open dismissable layers: popovers, menus, listboxes, sheets.
 *
 * Escape (or any close request) and outside presses only ever reach the topmost layer that handles them,
 * so nested overlays close one at a time. One set of document listeners serves every layer, and it
 * exists only while a layer is open. `useDismiss` registers layers; other code may read the stack.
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
  if (!top) return false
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
  // Consumed even if the owner keeps the layer open: layers below must not react to the same key.
  event.preventDefault()
  top.dismiss('escape', event)
}

function onPointerdown(event: PointerEvent) {
  const top = topLayer((layer) => layer.outside())
  if (!top || isInsideLayer(top, event.composedPath())) return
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
