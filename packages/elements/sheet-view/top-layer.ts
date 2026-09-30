// Native layers above a sheet: popovers, pickers and modal dialogs the page opened over it.
// The dismiss controller only knows its registered layers, so without this a sheet would take
// Escape and outside presses meant for a menu or a confirm dialog shown above it. There is no
// API that lists the top layer in order, so opening order is recorded here: `beforetoggle` and
// `toggle` for popovers and dialogs, and the `open` attribute for dialogs in engines without
// dialog toggle events. One set of document listeners serves every sheet.

const order = new WeakMap<Element, number>()
let sequence = 0
let installed = false

function isOpen(element: Element) {
  if (element instanceof HTMLDialogElement && element.open) return true
  try {
    return element.matches(':popover-open')
  } catch {
    return false
  }
}

function note(event: Event) {
  const target = event.target
  if (!(target instanceof Element)) return
  const { newState } = event as ToggleEvent
  if (newState === 'open') {
    // beforetoggle comes first, in the order of the calls; toggle only fills in a missed one.
    if (event.type === 'beforetoggle' || !order.has(target)) order.set(target, ++sequence)
  } else if (event.type === 'toggle' && newState === 'closed' && !isOpen(target)) order.delete(target)
}

function install() {
  if (installed || typeof document === 'undefined') return
  installed = true
  document.addEventListener('beforetoggle', note, { capture: true })
  document.addEventListener('toggle', note, { capture: true })
  new MutationObserver((records) => {
    for (const { target } of records) {
      if (!(target instanceof HTMLDialogElement)) continue
      if (!target.open) order.delete(target)
      else if (!order.has(target)) order.set(target, ++sequence)
    }
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ['open'] })
}

/** Records that `element` is open, if nothing recorded it yet (open at load, or before `install`). */
export function markOpen(element: Element) {
  install()
  if (!order.has(element)) order.set(element, ++sequence)
}

function matchesSafe(element: Element, selector: string) {
  try {
    return element.matches(selector)
  } catch {
    return false
  }
}

function focusedIn(element: Element) {
  let node: Node | null = document.activeElement
  while (node && node.nodeType === Node.ELEMENT_NODE && (node as Element).shadowRoot?.activeElement) {
    node = (node as Element).shadowRoot!.activeElement
  }
  for (; node; node = node.parentNode ?? (node instanceof ShadowRoot ? node.host : null)) {
    if (node === element) return true
  }
  return false
}

export type LayerUse = 'escape' | 'press'

/**
 * Open native layers above `container`. For `escape`, only those that close on Escape: auto and
 * hint popovers, open select pickers, and modal dialogs whose `closedby` isn't `none`. For
 * `press`, every popover, picker and modal dialog above it: presses inside them are not outside.
 */
export function layersAbove(container: Element, use: LayerUse): Element[] {
  install()
  const mine = order.get(container) ?? 0
  const found: Element[] = []
  for (const element of document.querySelectorAll('dialog[open], [popover], select')) {
    if (element === container || element.contains(container)) continue
    let escapes: boolean
    if (element instanceof HTMLSelectElement) {
      if (!matchesSafe(element, ':open')) continue
      escapes = true
    } else if (element instanceof HTMLDialogElement && !element.hasAttribute('popover')) {
      if (!matchesSafe(element, ':modal')) continue
      escapes = (element.getAttribute('closedby') ?? '').toLowerCase() !== 'none'
    } else {
      if (!matchesSafe(element, ':popover-open')) continue
      escapes = (element.getAttribute('popover') ?? '').toLowerCase() !== 'manual'
    }
    if (use === 'escape' && !escapes) continue
    // Opened after the container, or inside it (it can't have opened first), or holding focus.
    const above = container.contains(element) || (order.get(element) ?? 0) > mine || focusedIn(element)
    if (above) found.push(element)
  }
  return found
}
