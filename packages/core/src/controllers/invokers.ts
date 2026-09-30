/**
 * Invokers of a popover host: the `commandfor`, `popovertarget` and `interestfor` elements that
 * point at it. Plain functions over the DOM; nothing runs on import, so schemas that import them
 * still load in Node for the manifest.
 */

/** How an invoker relates to its popover. */
export type InvokerKind = 'toggle' | 'hide' | 'interest'

interface Invoker extends Element {
  commandForElement?: Element | null
  popoverTargetElement?: Element | null
  interestForElement?: Element | null
  command?: string
}

const SELECTOR = '[commandfor], [popovertarget], [interestfor]'

/**
 * What `node` does to `target`, or `null` when it doesn't point at it. `commandfor` with
 * `toggle-popover` or `show-popover` and `popovertarget` toggle it, `hide-popover` and
 * `popovertargetaction="hide"` hide it, `interestfor` shows it on interest.
 */
export function kindOf(node: Element, target: Element): InvokerKind | null {
  const invoker = node as Invoker
  const id = target.id
  // The reflected property when the engine (or a polyfill) has it, else the attribute.
  const points = (element: Element | null | undefined, attribute: string) =>
    element === target || (!!id && element === undefined && node.getAttribute(attribute) === id)
  if (points(invoker.interestForElement, 'interestfor')) return 'interest'
  if (points(invoker.commandForElement, 'commandfor')) {
    const command = (invoker.command ?? node.getAttribute('command') ?? '').toLowerCase()
    if (command === 'toggle-popover' || command === 'show-popover') return 'toggle'
    return command === 'hide-popover' ? 'hide' : null
  }
  if (points(invoker.popoverTargetElement, 'popovertarget')) {
    return node.getAttribute('popovertargetaction')?.toLowerCase() === 'hide' ? 'hide' : 'toggle'
  }
  return null
}

/** Every invoker of `target` in its tree, in document order. */
export function invokersOf(target: Element): Element[] {
  const root = target.getRootNode()
  if (!(root instanceof Document || root instanceof ShadowRoot)) return []
  return [...root.querySelectorAll(SELECTOR)].filter((node) => node !== target && kindOf(node, target) !== null)
}

/** The element a popover should grow out of when nothing else says: its first opener, else its first interest source. */
export function firstInvoker(target: Element, list = invokersOf(target)): Element | null {
  return (
    list.find((node) => kindOf(node, target) === 'toggle' && !target.contains(node)) ??
    list.find((node) => kindOf(node, target) === 'interest') ??
    null
  )
}

/** The attributes that make an element an invoker, or change what it does. */
const ATTRIBUTES = ['commandfor', 'popovertarget', 'interestfor', 'command', 'popovertargetaction', 'id']

interface Watch {
  observer: MutationObserver
  callbacks: Set<() => void>
}

const watches = new WeakMap<Document | ShadowRoot, Watch>()

/** Whether a mutation can add, remove or retarget an invoker. */
function relevant(record: MutationRecord) {
  if (record.type === 'attributes') return true
  const nodes = [...record.addedNodes, ...record.removedNodes]
  return nodes.some((node) => node instanceof Element && (node.matches(SELECTOR) || node.querySelector(SELECTOR) !== null))
}

/**
 * Calls `callback` when invokers appear, disappear or are retargeted in `target`'s tree, for
 * example when a framework renders a button after the popover. One observer per tree serves
 * every caller in it. Returns the cleanup.
 */
export function watchInvokers(target: Element, callback: () => void) {
  const root = target.getRootNode()
  if (!(root instanceof Document || root instanceof ShadowRoot)) return () => {}
  let entry = watches.get(root)
  if (!entry) {
    const callbacks = new Set<() => void>()
    const observer = new MutationObserver((records) => {
      if (records.some(relevant)) for (const run of Array.from(callbacks)) run()
    })
    observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ATTRIBUTES })
    entry = { observer, callbacks }
    watches.set(root, entry)
  }
  const { observer, callbacks } = entry
  callbacks.add(callback)
  return () => {
    callbacks.delete(callback)
    if (callbacks.size) return
    observer.disconnect()
    watches.delete(root)
  }
}
