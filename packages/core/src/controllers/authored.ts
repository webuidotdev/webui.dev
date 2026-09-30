// Attributes an element fills in on author nodes (roles, ids, relations; docs/contracts/element-api.md
// §1.1): only what the author left out is written, and later updates touch only the values the
// element wrote itself. One record per page, shared by every element: a value an element wrote is
// never mistaken for the author's.

/** The values elements wrote, per node and attribute. */
const filled = new WeakMap<Element, Map<string, string>>()

/**
 * Sets `name` to `value` unless the author wrote it. Later calls update the value an element
 * wrote; an author value (or one someone else changed since) is kept.
 */
export function fill(el: Element, name: string, value: string) {
  const mine = filled.get(el)
  const current = el.getAttribute(name)
  if (current !== null && current !== mine?.get(name)) return
  if (current !== value) el.setAttribute(name, value)
  if (mine) mine.set(name, value)
  else filled.set(el, new Map([[name, value]]))
}

/** Removes `name` if an element wrote it and it still holds that value. */
export function unfill(el: Element, name: string) {
  const mine = filled.get(el)
  if (!mine?.has(name)) return
  if (el.getAttribute(name) === mine.get(name)) el.removeAttribute(name)
  mine.delete(name)
}

/** The value the author wrote for `name`, or null when it is missing or an element filled it in. */
export function authored(el: Element, name: string) {
  const value = el.getAttribute(name)
  return value !== null && value !== filled.get(el)?.get(name) ? value : null
}
