import { first } from './polyfill.ts'

/**
 * Gives an attribute a behavior. `connect` runs for every element that has the attribute, now and
 * later, and again when its value changes. `signal` aborts when the element leaves or loses it.
 * A name is taken once, as with a tag, so a second copy of the library changes nothing. `part` tells
 * two behaviors of one attribute apart.
 */
export function attribute(
  name: string,
  connect: (element: HTMLElement, value: string, signal: AbortSignal) => void,
  part = '',
) {
  if (!first(`[${name}]${part}`)) return
  const live = new WeakMap<Element, AbortController>()

  const sync = (element: HTMLElement) => {
    live.get(element)?.abort()
    const value = element.isConnected ? element.getAttribute(name) : null
    if (value === null) return
    const controller = new AbortController()
    live.set(element, controller)
    connect(element, value, controller.signal)
  }
  const each = (node: Node) => {
    if (!(node instanceof Element)) return
    if (node.hasAttribute(name)) sync(node as HTMLElement)
    node.querySelectorAll<HTMLElement>(`[${name}]`).forEach(sync)
  }

  new MutationObserver((records) => {
    for (const { type, target, removedNodes, addedNodes } of records) {
      if (type === 'attributes') sync(target as HTMLElement)
      removedNodes.forEach(each)
      addedNodes.forEach(each)
    }
  }).observe(document, { subtree: true, childList: true, attributeFilter: [name] })
  each(document.documentElement)
}
