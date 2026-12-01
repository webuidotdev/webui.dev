// Custom Highlight API marks: accent- and case-insensitive matches, block boundaries, exclusions,
// and owners that share one highlight name.
import { afterEach, describe, expect, it } from 'vitest'
import { effectScope } from '../../../src/reactivity'
import { findMatches, useHighlight } from '../../../src/controllers/highlight'
import { h } from './harness'

afterEach(() => {
  document.body.replaceChildren()
  CSS.highlights.clear()
})

const texts = (ranges: Range[]) => ranges.map((range) => range.toString())

describe('findMatches', () => {
  it('matches every word of the query, ignoring case, accents and spacing', () => {
    const root = h('p', {}, 'Crème brûlée and CREME   fraîche')
    document.body.append(root)
    expect(texts(findMatches(root, 'creme'))).toEqual(['Crème', 'CREME'])
    expect(texts(findMatches(root, '  brulee   fraiche '))).toEqual(['brûlée', 'fraîche'])
    expect(findMatches(root, '   ')).toEqual([])
  })

  it('joins inline markup but never text across blocks, parts or excluded nodes', () => {
    const root = h('div', {}, h('span', {}, h('b', {}, 'Ap'), 'ple'), h('div', {}, 'pie'), h('span', { 'data-part': 'description' }, 'apple pie'))
    document.body.append(root)
    expect(texts(findMatches(root, 'apple'))).toEqual(['Apple', 'apple'])
    expect(texts(findMatches(root, 'lepie'))).toEqual([])
    expect(texts(findMatches(root, 'apple', { exclude: '[data-part~="description"]' }))).toEqual(['Apple'])
  })

  it('skips hidden text', () => {
    const root = h('p', {}, 'Visible ', h('span', { 'aria-hidden': 'true' }, 'visible'), h('span', { hidden: '' }, 'visible'))
    document.body.append(root)
    expect(texts(findMatches(root, 'visible'))).toEqual(['Visible'])
  })
})

describe('useHighlight', () => {
  it('paints under one name for every owner, and each owner clears only its own ranges', () => {
    const first = h('p', {}, 'alpha')
    const second = h('p', {}, 'alpha beta')
    document.body.append(first, second)
    const scope = effectScope()
    const a = scope.run(() => useHighlight())!
    const b = useHighlight()
    a.mark([first], 'alpha')
    b.mark([second], 'beta')
    expect(texts([...CSS.highlights.get('match')!] as Range[]).toSorted()).toEqual(['alpha', 'beta'])
    scope.stop()
    expect(texts([...CSS.highlights.get('match')!] as Range[])).toEqual(['beta'])
    b.clear()
    expect(CSS.highlights.has('match')).toBe(false)
  })
})
