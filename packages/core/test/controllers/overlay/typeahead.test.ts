import { afterEach, describe, expect, it } from 'vitest'
import { ref } from '../../../src/reactivity'
import { useTypeahead } from '../../../src/controllers/typeahead'
import { cleanup, h, inScope, sleep } from './harness'

afterEach(cleanup)

const fruits = ['Apple', 'Apricot', 'Banana', 'Blueberry', 'Cherry', 'Éclair']

function key(value: string, init: KeyboardEventInit = {}) {
  return new KeyboardEvent('keydown', { key: value, cancelable: true, ...init })
}

function setup(timeout = 500) {
  const current = ref(-1)
  const skipCherry = ref(false)
  const { result } = inScope(() =>
    useTypeahead(fruits, (fruit) => fruit, { timeout, current, skip: (fruit) => fruit === 'Cherry' && skipCherry.value }),
  )
  /** Types a key and moves the current item to the match, as a list would. */
  const type = (value: string, init?: KeyboardEventInit) => {
    const index = result.onKey(key(value, init))
    if (index >= 0) current.value = index
    return index
  }
  return { current, type, skipCherry, ...result }
}

describe('useTypeahead', () => {
  it('finds the first item starting with the typed character', () => {
    const { type } = setup()
    expect(type('b')).toBe(2)
  })

  it('extends the search while typing quickly, staying on a matching item', () => {
    const { type } = setup()
    expect(type('b')).toBe(2)
    expect(type('l')).toBe(3)
    expect(type('u')).toBe(3)
  })

  it('cycles through items with the same first letter when a character repeats', () => {
    const { type } = setup()
    expect(type('a')).toBe(0)
    expect(type('a')).toBe(1)
    expect(type('a')).toBe(0)
  })

  it('starts a new search after the timeout, from the current item', async () => {
    const { type } = setup(40)
    expect(type('b')).toBe(2)
    await sleep(80)
    expect(type('a')).toBe(0)
    await sleep(80)
    expect(type('b')).toBe(2)
    await sleep(80)
    // A single character moves past the current item.
    expect(type('b')).toBe(3)
  })

  it('ignores case and accents, and skips items', () => {
    const { type, skipCherry, reset } = setup()
    expect(type('E')).toBe(5)
    reset()
    skipCherry.value = true
    expect(type('c')).toBe(-1)
  })

  it('takes Space only inside a search, and ignores modified and named keys', () => {
    const { onKey } = setup()
    const space = key(' ')
    expect(onKey(space)).toBe(-1)
    expect(space.defaultPrevented).toBe(false)
    expect(onKey(key('a', { ctrlKey: true }))).toBe(-1)
    expect(onKey(key('ArrowDown'))).toBe(-1)
    const typed = key('c')
    expect(onKey(typed)).toBe(4)
    expect(typed.defaultPrevented).toBe(true)
  })

  it('matches multi-word labels with a space typed mid-search', () => {
    const { result } = inScope(() => useTypeahead(['New Delhi', 'New York', 'Newark'], (city) => city))
    for (const character of 'new ') result.onKey(key(character))
    expect(result.onKey(key('y'))).toBe(1)
  })

  it('starts from the focused element when no current index is given', () => {
    const items = ['One', 'Two', 'Three'].map((label) => h('button', {}, label))
    const { result } = inScope(() => useTypeahead(items, (item) => item.textContent ?? ''))
    const list = h('div', {}, ...items)
    document.body.append(list)
    let found = -1
    items[1]!.addEventListener('keydown', (event) => (found = result.onKey(event)))
    items[1]!.dispatchEvent(new KeyboardEvent('keydown', { key: 't', bubbles: true, cancelable: true }))
    expect(found).toBe(2)
  })

  it('says whether a search is in progress, so Space can join it', async () => {
    const { type, searching, reset } = setup(80)
    expect(searching()).toBe(false)
    type('b')
    expect(searching()).toBe(true)
    reset()
    expect(searching()).toBe(false)
    type('b')
    await sleep(120)
    expect(searching()).toBe(false)
  })
})
