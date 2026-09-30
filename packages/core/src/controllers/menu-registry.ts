/**
 * The menu registry every menu element shares: which hosts are menus, who opened each one and where
 * focus goes when it opens. It imports nothing, so an element class can register itself at connect
 * without loading the menu behavior (`menu.ts`, which re-exports all of this).
 */

/** Where focus goes when a menu opens: its first or last item, the menu itself, or nowhere (it stays put). */
export type MenuIntent = 'first' | 'last' | 'menu' | 'none'

/** Every connected menu host, registered by the element classes (`menus.add(this)` at connect). */
export const menus = new WeakSet<Element>()
/** The element each open menu was opened from: an invoker, or an item of the parent menu. */
export const openers = new WeakMap<Element, Element | null>()
/** Where focus should go when a menu opens, set by whoever opens it and consumed once it is open. */
export const intents = new WeakMap<Element, MenuIntent>()

export const isMenu = (node: unknown): node is HTMLElement => node instanceof HTMLElement && menus.has(node)
