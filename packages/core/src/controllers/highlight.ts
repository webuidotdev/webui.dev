// Text highlights through the CSS Custom Highlight API: matched characters are painted with
// `::highlight(<name>)` without wrapping them in <mark>, so the DOM, the accessibility tree and
// the author's markup stay as they are. Where the API is missing nothing is painted.
import { getCurrentScope, onScopeDispose } from '../reactivity'
import { normalizeQuery } from './listbox'

/** Inline elements whose text runs on with its neighbours; any other element, or a part, is a boundary. */
const INLINE = new Set([
  'a', 'abbr', 'b', 'bdi', 'bdo', 'cite', 'code', 'data', 'dfn', 'em', 'i', 'kbd', 'mark', 'q', 's', 'samp',
  'small', 'span', 'strong', 'sub', 'sup', 'time', 'u', 'var',
])

const supported = () => typeof CSS !== 'undefined' && 'highlights' in CSS && typeof Highlight !== 'undefined'

/** Ranges per highlight name and owner: owners share a name without clearing each other's. */
const owners = new Map<string, Map<object, Range[]>>()

function paint(name: string) {
  const byOwner = owners.get(name)
  const ranges = byOwner ? [...byOwner.values()].flat() : []
  if (ranges.length) CSS.highlights.set(name, new Highlight(...ranges))
  else CSS.highlights.delete(name)
}

function block(node: Node, root: Element) {
  let element = node.parentElement
  while (element && element !== root && INLINE.has(element.localName) && !element.hasAttribute('data-part')) element = element.parentElement
  return element
}

/**
 * The ranges of `root`'s text that match the words of `query`, compared like `normalizeQuery`:
 * case, accents and runs of whitespace don't matter. Text in separate blocks never joins into one
 * match. Hidden text (`hidden`, `aria-hidden`) is skipped, and so is text inside `exclude`.
 */
export function findMatches(root: Element, query: string, { exclude }: { exclude?: string } = {}): Range[] {
  const words = normalizeQuery(query).split(' ').filter(Boolean)
  if (!words.length) return []
  const ranges: Range[] = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => {
      const parent = node.parentElement
      if (parent?.closest('[hidden], [aria-hidden="true"], script, style, template')) return NodeFilter.FILTER_REJECT
      const excluded = exclude ? parent?.closest(exclude) : null
      return excluded && root.contains(excluded) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    },
  })
  // One run of text per block: its normalized form, and where each normalized character came from.
  let normalized = ''
  let origins: [Text, number, number][] = []
  let current: Element | null | undefined
  const flush = () => {
    for (const word of words) {
      let at = normalized.indexOf(word)
      while (at >= 0) {
        const start = origins[at]!
        const end = origins[at + word.length - 1]!
        const range = document.createRange()
        range.setStart(start[0], start[1])
        range.setEnd(end[0], end[2])
        ranges.push(range)
        at = normalized.indexOf(word, at + word.length)
      }
    }
    normalized = ''
    origins = []
  }
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    const parent = block(node, root)
    if (parent !== current) {
      flush()
      current = parent
    }
    const text = node.data
    let offset = 0
    for (const character of text) {
      const next = offset + character.length
      const form = /\s/.test(character) ? ' ' : character.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase()
      for (const piece of form) {
        if (piece === ' ' && (normalized === '' || normalized.endsWith(' '))) continue
        normalized += piece
        origins.push([node, offset, next])
      }
      offset = next
    }
  }
  flush()
  return ranges
}

/**
 * Paints matches under a highlight name (`match` by default, styled by the base CSS like <mark>).
 * Inside a behavior or effect scope, the ranges go away with the scope.
 */
export function useHighlight(name = 'match') {
  const owner = {}
  const set = (ranges: Range[]) => {
    if (!supported()) return
    let byOwner = owners.get(name)
    if (!byOwner) owners.set(name, (byOwner = new Map()))
    if (ranges.length) byOwner.set(owner, ranges)
    else byOwner.delete(owner)
    paint(name)
  }
  /** Paints the matches of `query` in each root, replacing what this owner painted before. */
  const mark = (roots: Iterable<Element>, query: string, options?: { exclude?: string }) =>
    set([...roots].flatMap((root) => findMatches(root, query, options)))
  const clear = () => set([])
  if (getCurrentScope()) onScopeDispose(clear)
  return { mark, clear, set }
}
