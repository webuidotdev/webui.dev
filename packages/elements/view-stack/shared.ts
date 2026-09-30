// Module-level helpers of <view-stack>, shared by every instance. (Everything inside
// `<script setup>` runs once per mount; what must outlive a mount or be shared lives here.)

/** Width (px) of the zone along the inline-start edge where a swipe back can begin. */
export const EDGE_ZONE = 20

/**
 * Distance (px) from the screen edge that belongs to the browser: Safari's own back swipe
 * starts there. A stack flush with the screen edge starts its zone this far in.
 */
export const EDGE_GUARD = 12

/** A slow release commits past this share of the width; a flick (> 0.11 px/ms) decides by its direction. */
export const COMMIT_SHARE = 0.5

/** How far the previous view sits toward the start while it is covered, as a share of its width. */
export const PARALLAX = 0.3

/** The first heading of a view: its large title when it has one. */
export function headingOf(view: Element) {
  return (
    view.querySelector<HTMLElement>('[data-part="large-title"]') ??
    view.querySelector<HTMLElement>('h1, h2, h3, h4, h5, h6, [role="heading"]')
  )
}

const FOCUSABLE =
  'a[href], area[href], button, input:not([type="hidden"]), select, textarea, iframe, summary, [contenteditable]:not([contenteditable="false"]), [tabindex]'

/** True when `el` can take focus when asked to: natively focusable, or with a tabindex. */
export function focusable(el: Element): el is HTMLElement {
  if (!(el instanceof HTMLElement) || !el.isConnected) return false
  if (!el.matches(FOCUSABLE)) return false
  if ((el as HTMLButtonElement).disabled) return false
  return !el.closest('[inert], [hidden]')
}

/** The focused element, looking through open shadow roots. */
export function deepActiveElement(root: DocumentOrShadowRoot = document): Element | null {
  const active = root.activeElement
  return active?.shadowRoot ? (deepActiveElement(active.shadowRoot) ?? active) : active
}

/** The nearest ancestor of `el` that scrolls vertically, or null for the viewport. */
export function scrollParent(el: Element) {
  for (let node = el.parentElement; node && node !== el.ownerDocument.body && node !== el.ownerDocument.documentElement; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node)
    if (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') return node
  }
  return null
}

/** True when `el` scrolls on its own block axis. */
export function scrolls(el: Element) {
  const { overflowY } = getComputedStyle(el)
  return overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay'
}

export const sameList = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((item, i) => item === b[i])

/** True when `prefix` is a proper prefix of `list`. */
export const startsWith = (list: readonly string[], prefix: readonly string[]) =>
  prefix.length < list.length && prefix.every((item, i) => item === list[i])

/**
 * A history record of one stack: its view names, how many of its entries are chained, and the
 * entry it was written for. Other stacks (and routers that copy `history.state`) carry the
 * record into their own entries unchanged; `entry` tells the stack's own entries from those.
 */
export interface HistoryRecord {
  stack: string[]
  depth: number
  entry: string | null
}

/** Key in `history.state` of the id of the stack that wrote the entry last (shared by all stacks). */
export const ENTRY_KEY = 'view-stack:entry'

let entrySequence = 0
/** A new id for a history entry: unique within the session, readable in devtools. */
export const newEntryId = () => `${Date.now().toString(36)}-${(++entrySequence).toString(36)}-${Math.random().toString(36).slice(2, 8)}`

export function parseRecord(value: unknown): HistoryRecord | null {
  if (!value || typeof value !== 'object') return null
  const { stack, depth, entry } = value as Partial<HistoryRecord>
  if (!Array.isArray(stack) || !stack.length || !stack.every((name) => typeof name === 'string')) return null
  return {
    stack: [...stack],
    depth: typeof depth === 'number' && depth >= 1 ? Math.floor(depth) : 1,
    entry: typeof entry === 'string' ? entry : null,
  }
}

/** `#name` → name, or '' for an empty or malformed hash. */
export function hashName(hash: string) {
  try {
    return decodeURIComponent(hash.slice(1))
  } catch {
    return ''
  }
}

/** `history` attribute → mode: null (in memory), 'state' or 'hash'. */
export function historyMode(value: string | null | undefined) {
  if (value == null || value === 'none' || value === 'false') return null
  return value === 'hash' ? 'hash' : 'state'
}

/**
 * Custom properties a document-wide transition needs from the stack: its pseudo-elements inherit
 * from the root, not the stack (`forward` in webui.dev/transitions copies them over).
 */
export const FORWARDED = [
  '--view-stack-parallax',
  '--view-stack-dim',
  '--view-stack-duration',
  '--view-stack-easing',
  '--view-stack-recede-scale',
  '--view-stack-zoom-radius',
] as const

/** The zoom's morph pair carries this `view-transition-class`, so the skin styles the morph and no other named element. */
export const MORPH_CLASS = 'view-stack-morph'
