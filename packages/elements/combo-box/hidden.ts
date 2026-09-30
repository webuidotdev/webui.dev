/**
 * `hidden` that the filtering wrote on each node, shared by every instance and every mount, so an
 * option you hid yourself (a `hidden` the element didn't write) stays out of the list, even after
 * the element is moved and mounts again.
 */
export const filtered = new WeakMap<Element, boolean>()
