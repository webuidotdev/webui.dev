// View progress: the maths behind `view()` and named view timelines, in script. `scroll-scene`
// uses it for its states in every engine and, where scroll-driven animations are missing, to
// scrub the animations bound to its timeline; `useScrollScrub` uses it for `range`. Pure
// functions over layout reads, no Vue and no Motion.
//
// Positions are measured along the scroll direction as "scroll consumed since the subject's
// start edge met the scrollport's end edge": 0 is `cover 0%`, H + V is `cover 100%`, where H is
// the subject's size and V the scrollport's, both on the axis. The named ranges follow the spec:
//
//   cover           [0, H + V]
//   contain         [min(H, V), max(H, V)]
//   entry           [0, min(H, V)]
//   exit            [max(H, V), H + V]
//   entry-crossing  [0, H]
//   exit-crossing   [V, H + V]

export const RANGE_NAMES = ['cover', 'contain', 'entry', 'exit', 'entry-crossing', 'exit-crossing'] as const
export type RangeName = (typeof RANGE_NAMES)[number]

export interface RangeOffset {
  value: number
  unit: '%' | 'px'
}

export interface RangePoint {
  name: RangeName
  offset: RangeOffset
}

export interface ViewRange {
  start: RangePoint
  end: RangePoint
}

/** `cover 0% cover 100%`, what `animation-range: normal` means on a view timeline. */
export const COVER_RANGE: Readonly<ViewRange> = Object.freeze<ViewRange>({
  start: { name: 'cover', offset: { value: 0, unit: '%' } },
  end: { name: 'cover', offset: { value: 100, unit: '%' } },
})

const isName = (token: string): token is RangeName => (RANGE_NAMES as readonly string[]).includes(token)

/** A `<length-percentage>` in px, %, rem or em (`0` may drop its unit); null otherwise. */
function parseOffset(token: string | undefined, rootFontSize: number): RangeOffset | null {
  const match = token?.match(/^(-?(?:\d+\.?\d*|\.\d+))(%|px|rem|em)?$/)
  if (!match) return null
  const value = Number(match[1])
  const unit = match[2]
  if (!unit) return value === 0 ? { value: 0, unit: '%' } : null
  if (unit === '%') return { value, unit: '%' }
  return { value: unit === 'px' ? value : value * rootFontSize, unit: 'px' }
}

/**
 * Parses an `animation-range` value: `entry`, `entry 20%`, `entry 0% cover 30%`, `contain exit`,
 * `10% 90%` or `normal`. Returns null when the text isn't one (an empty text is `normal`).
 */
export function parseRange(text: string | null | undefined, rootFontSize = 16): ViewRange | null {
  const tokens = (text ?? '').trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (!tokens.length) return COVER_RANGE
  let index = 0

  /** One point: a name, an offset, or both; `normal` stands for the whole cover range. */
  const point = (fallback: number) => {
    let name: RangeName | undefined
    let normal = false
    if (tokens[index] === 'normal') {
      normal = true
      index++
    } else if (isName(tokens[index] ?? '')) name = tokens[index++] as RangeName // explicit: narrowed by isName
    const offset = normal ? null : parseOffset(tokens[index], rootFontSize)
    if (offset) index++
    if (!normal && !name && !offset) return null
    return { named: !!name, point: { name: name ?? 'cover', offset: offset ?? { value: fallback, unit: '%' as const } } }
  }

  const start = point(0)
  if (!start) return null
  let end: RangePoint
  if (index < tokens.length) {
    const parsed = point(100)
    if (!parsed) return null
    end = parsed.point
  } else if (start.named) {
    // `entry` or `entry 20%`: the range ends where the named range does.
    end = { name: start.point.name, offset: { value: 100, unit: '%' } }
  } else {
    end = COVER_RANGE.end
  }
  if (index < tokens.length) return null
  return { start: start.point, end }
}

const formatPoint = ({ name, offset }: RangePoint) => `${name} ${Math.round(offset.value * 1000) / 1000}${offset.unit}`

/** The range in full, the way `animation-range` reads it: `entry 0% cover 30%`. */
export function formatRange(range: ViewRange) {
  return `${formatPoint(range.start)} ${formatPoint(range.end)}`
}

/** Where a named range starts and ends, in scroll consumed since `cover 0%`. */
function namedRange(name: RangeName, subject: number, port: number): [number, number] {
  const low = Math.min(subject, port)
  const high = Math.max(subject, port)
  switch (name) {
    case 'contain':
      return [low, high]
    case 'entry':
      return [0, low]
    case 'exit':
      return [high, subject + port]
    case 'entry-crossing':
      return [0, subject]
    case 'exit-crossing':
      return [port, subject + port]
    default:
      return [0, subject + port]
  }
}

function resolvePoint({ name, offset }: RangePoint, subject: number, port: number) {
  const [from, to] = namedRange(name, subject, port)
  return from + (offset.unit === '%' ? (offset.value / 100) * (to - from) : offset.value)
}

/** The range's start and end positions for a subject of this size in a scrollport of this size. */
export function rangeBounds(range: ViewRange, subject: number, port: number): [number, number] {
  return [resolvePoint(range.start, subject, port), resolvePoint(range.end, subject, port)]
}

/** Where a subject is along its scroll container's axis. */
export interface ViewMeasure {
  /** Scroll consumed since the subject's start edge met the scrollport's end edge. */
  position: number
  /** The subject's size on the axis. */
  subject: number
  /** The scrollport's size on the axis, less its insets. */
  port: number
}

/** 0 before the range, 1 at or past its end, linear in between. */
export function rangeProgress(range: ViewRange, { position, subject, port }: ViewMeasure) {
  const [start, end] = rangeBounds(range, subject, port)
  if (end <= start) return position >= end ? 1 : 0
  return Math.min(Math.max((position - start) / (end - start), 0), 1)
}

/* ------------------------------------------------------------------ scroll containers */

const SCROLLS = new Set(['auto', 'scroll', 'hidden', 'overlay'])

/** The parent in the flat tree: the slot a node is assigned to, its parent, or its shadow host. */
export function flatParent(node: Element): Element | null {
  if (node.assignedSlot) return node.assignedSlot
  if (node.parentElement) return node.parentElement
  const root = node.getRootNode()
  return root instanceof ShadowRoot ? root.host : null
}

/** The document's scroller: `<html>` in standards mode. */
export function documentScroller(node: Element) {
  return node.ownerDocument.scrollingElement ?? node.ownerDocument.documentElement
}

/**
 * Whether `<body>` is a scroll container of its own. Its `overflow` moves to the viewport unless
 * `<html>` sets one itself (the app-shell layout: `html { overflow: hidden } body { overflow: auto }`).
 */
export function bodyScrolls(doc: Document) {
  const body = doc.body
  if (!body) return false
  const root = getComputedStyle(doc.documentElement)
  if (root.overflowX === 'visible' && root.overflowY === 'visible') return false
  const style = getComputedStyle(body)
  return SCROLLS.has(style.overflowX) || SCROLLS.has(style.overflowY)
}

/**
 * The nearest scroll container among the flat-tree ancestors, as view timelines pick it: any box
 * whose overflow isn't `visible` or `clip` on either axis. `<body>` counts only when its overflow
 * isn't the viewport's. Falls back to the document's scroller.
 */
export function scrollParent(el: Element) {
  const scroller = documentScroller(el)
  const body = el.ownerDocument.body
  for (let node = flatParent(el); node; node = flatParent(node)) {
    if (node === scroller) break
    if (node === body) return bodyScrolls(el.ownerDocument) ? body : scroller
    if (node instanceof HTMLSlotElement) continue
    const style = getComputedStyle(node)
    if (SCROLLS.has(style.overflowX) || SCROLLS.has(style.overflowY)) return node
  }
  return scroller
}

/** The nearest flat-tree ancestor that matches `selector`; null when none does or it's invalid. */
export function closestFlat(el: Element, selector: string) {
  try {
    for (let node = flatParent(el); node; node = flatParent(node)) if (node.matches(selector)) return node
  } catch {
    // An invalid selector matches nothing.
  }
  return null
}

/* ------------------------------------------------------------------ measuring */

/** A scroll container's scrollport, measured once per layout change. */
export interface ScrollPort {
  container: Element
  /** Whether the container is the document's scroller (its scrollport is the viewport). */
  root: boolean
  horizontal: boolean
  /** Right to left on a horizontal axis: the scroll origin is on the right. */
  mirrored: boolean
  /** Insets from `scroll-padding`, which the default `view-timeline-inset: auto` uses. */
  insetStart: string
  insetEnd: string
}

export function describePort(container: Element, horizontal: boolean): ScrollPort {
  const root = container === documentScroller(container)
  const style = getComputedStyle(container)
  const mirrored = horizontal && style.direction === 'rtl'
  const start = horizontal ? style.scrollPaddingLeft : style.scrollPaddingTop
  const end = horizontal ? style.scrollPaddingRight : style.scrollPaddingBottom
  return { container, root, horizontal, mirrored, insetStart: mirrored ? end : start, insetEnd: mirrored ? start : end }
}

/** An inset in px: lengths are already px when computed, percentages resolve against the port. */
function insetPx(value: string, size: number) {
  if (!value || value === 'auto') return 0
  const number = parseFloat(value)
  if (!Number.isFinite(number)) return 0
  return value.endsWith('%') ? (number / 100) * size : number
}

/**
 * Where an element's border box starts in the document, from layout: the `offsetTop` (or
 * `offsetLeft`) chain. Unlike `getBoundingClientRect()`, it ignores transforms, as view timelines
 * do, so an effect that moves its own subject doesn't feed back into its progress. Scroll offsets
 * of the chain's scrollers aren't in it either; `measureView` subtracts the port's own.
 */
function layoutStart(el: HTMLElement, horizontal: boolean) {
  const body = el.ownerDocument.body
  if (el === body) {
    // `body.offsetTop` is 0 by definition; its margin is where it really starts.
    const style = getComputedStyle(body)
    return parseFloat(horizontal ? style.marginLeft : style.marginTop) || 0
  }
  let total = 0
  for (let node: HTMLElement | null = el; node; ) {
    total += horizontal ? node.offsetLeft : node.offsetTop
    const parent = node.offsetParent as HTMLElement | null // explicit: offsetParent is typed Element
    // Offsets from `<body>` are from the document's origin already.
    if (parent === body) break
    if (parent) total += horizontal ? parent.clientLeft : parent.clientTop
    node = parent
  }
  return total
}

/** The scroll offset that moves content along the port's axis. */
export function scrollOffset(port: ScrollPort) {
  const { container, horizontal } = port
  return horizontal ? container.scrollLeft : container.scrollTop
}

/** Where `subject` is in the port, from layout (transforms ignored, as native view timelines do). */
export function measureView(subject: Element, port: ScrollPort): ViewMeasure {
  const { container, horizontal, mirrored } = port
  const portSize = horizontal ? container.clientWidth : container.clientHeight
  let subjectStart: number
  let size: number
  if (subject instanceof HTMLElement && container instanceof HTMLElement && subject.offsetParent !== null) {
    // Start relative to the scrollport's padding edge, in the frame the content is scrolled to.
    const origin = port.root ? 0 : layoutStart(container, horizontal) + (horizontal ? container.clientLeft : container.clientTop)
    subjectStart = layoutStart(subject, horizontal) - origin - scrollOffset(port)
    size = horizontal ? subject.offsetWidth : subject.offsetHeight
  } else {
    // SVG and fixed boxes have no offset chain: read the rendered box.
    const box = subject.getBoundingClientRect()
    let origin = 0
    if (!port.root) {
      const frame = container.getBoundingClientRect()
      origin = horizontal ? frame.left + container.clientLeft : frame.top + container.clientTop
    }
    subjectStart = (horizontal ? box.left : box.top) - origin
    size = horizontal ? box.width : box.height
  }
  let portStart = 0
  if (mirrored) {
    // Measure from the right: flip both boxes so "start" is the scroll origin's side.
    portStart = -portSize
    subjectStart = -(subjectStart + size)
  }
  const insetStart = insetPx(port.insetStart, portSize)
  const insetEnd = insetPx(port.insetEnd, portSize)
  const visible = Math.max(portSize - insetStart - insetEnd, 0)
  const portEnd = portStart + insetStart + visible
  return { position: portEnd - subjectStart, subject: size, port: visible }
}

/**
 * The progress (0–1) of `subject` through `range` of its scrollport, as a view timeline with that
 * `animation-range` would report it: 0 before the range, 1 at or past its end. `port` is a
 * scroll container (measured now) or a described port; `range` is a range or its text
 * (`entry 0% cover 30%`, `contain`). Transforms are ignored, as native view timelines ignore them.
 */
export function viewProgress(subject: Element, port: Element | ScrollPort, range: ViewRange | string = COVER_RANGE, horizontal = false) {
  const described = port instanceof Element ? describePort(port, horizontal) : port
  const parsed = typeof range === 'string' ? (parseRange(range) ?? COVER_RANGE) : range
  return rangeProgress(parsed, measureView(subject, described))
}
