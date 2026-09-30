// Parses the `detents` attribute into snap markers. Each marker's offset is a CSS length the
// track resolves on its own: the host is a size container, so percentages of the viewport
// become cqb (bottom, top) or cqi (start, end) units, and `large`/`content` rest at the end of
// the panel (every offset is clamped to the panel in the mechanics).

export interface Detent {
  /** The name used by `detent`, `data-detent` and `detentchange`: a keyword or the token as written. */
  name: string
  /** Distance from the closed position, as a CSS length for the marker's `--detent`. */
  offset: string
}

/** `b` for the block axis (bottom, top), `i` for the inline axis (start, end). */
export type DetentAxis = 'b' | 'i'

const FULL = '100%'

/** Splits on whitespace outside parentheses, so `calc(20rem + 4svh)` stays one token. */
export function tokenize(value: string) {
  const tokens: string[] = []
  let depth = 0
  let current = ''
  for (const char of value.trim()) {
    if (char === '(') depth++
    else if (char === ')') depth = Math.max(0, depth - 1)
    if (/\s/.test(char) && depth === 0) {
      if (current) tokens.push(current)
      current = ''
    } else current += char
  }
  if (current) tokens.push(current)
  return tokens
}

function isLength(token: string) {
  if (token.startsWith('-') || /^[\d.]+$/.test(token)) return false
  return typeof CSS !== 'undefined' && CSS.supports('width', token)
}

/**
 * The detents of `value`, in the order written. Unknown tokens are reported through `onInvalid`
 * and skipped; with nothing valid left the sheet has one detent, `large`.
 */
export function parseDetents(value: string, axis: DetentAxis, onInvalid?: (token: string) => void): Detent[] {
  const detents: Detent[] = []
  for (const token of tokenize(value)) {
    const keyword = token.toLowerCase()
    if (keyword === 'large' || keyword === 'content') detents.push({ name: keyword, offset: FULL })
    else if (keyword === 'medium') detents.push({ name: keyword, offset: `50cq${axis}` })
    else if (/^\d*\.?\d+%$/.test(token)) detents.push({ name: token, offset: `${Number.parseFloat(token)}cq${axis}` })
    else if (isLength(token)) detents.push({ name: token, offset: token })
    else onInvalid?.(token)
  }
  if (!detents.length) return [{ name: 'large', offset: FULL }]
  // Duplicate names would be ambiguous for `detent` and `data-detent`: keep the first of each.
  return detents.filter((detent, index) => detents.findIndex((other) => other.name === detent.name) === index)
}
