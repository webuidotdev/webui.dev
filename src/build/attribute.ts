import { first } from './polyfill.ts'

/**
 * Our words on the browser's own tags. Each can be written with `data-` as well: `data-sortable` is
 * `sortable` in valid HTML, and a name that HTML will never take.
 */
const ours = new Set([
  'sortable',
  'selectable',
  'confirm',
  'async',
  'optimistic',
  'undo',
  'autosave',
  'autosubmit',
  'all',
  'search',
])
const warned = new Set<string>()

/** What an attribute says, by either of its names, or null. */
export function read(element: Element, name: string) {
  const short = element.getAttribute(name)
  if (!ours.has(name)) return short
  const long = element.getAttribute(`data-${name}`)
  // The day HTML has the word, the short one is the browser's and the long one stays ours.
  if (short === null || !(name in Object.getPrototypeOf(element))) return short ?? long
  if (!warned.has(name)) console.warn(`HTML has its own "${name}" now. For ours write "data-${name}".`, element)
  warned.add(name)
  return long
}

/** Matches an attribute of ours by either of its names. */
export const either = (name: string) => (ours.has(name) ? `:is([${name}], [data-${name}])` : `[${name}]`)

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
    const value = element.isConnected ? read(element, name) : null
    if (value === null) return
    const controller = new AbortController()
    live.set(element, controller)
    connect(element, value, controller.signal)
  }
  const each = (node: Node) => {
    if (!(node instanceof Element)) return
    if (node.matches(either(name))) sync(node as HTMLElement)
    node.querySelectorAll<HTMLElement>(either(name)).forEach(sync)
  }

  new MutationObserver((records) => {
    for (const { type, target, removedNodes, addedNodes } of records) {
      if (type === 'attributes') sync(target as HTMLElement)
      removedNodes.forEach(each)
      addedNodes.forEach(each)
    }
  }).observe(document, { subtree: true, childList: true, attributeFilter: [name, `data-${name}`] })
  each(document.documentElement)
}
