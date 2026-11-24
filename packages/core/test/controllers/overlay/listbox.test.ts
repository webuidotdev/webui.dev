import { afterEach, describe, expect, it } from 'vitest'
import { nextTick, ref } from '../../../src/reactivity'
import { matchScore, normalizeQuery, useListbox } from '../../../src/controllers/listbox'
import { cleanup, h, inApp, inScope } from './harness'

afterEach(cleanup)

interface Command {
  label: string
  value: string
  keywords?: string[]
  disabled?: boolean
}

const commands: Command[] = [
  { label: 'Open file', value: 'open' },
  { label: 'Close window', value: 'close' },
  { label: 'Toggle dark mode', value: 'theme', keywords: ['appearance', 'night'] },
  { label: 'Go to line', value: 'line', disabled: true },
  { label: 'Settings', value: 'settings', keywords: ['preferences'] },
  { label: 'Crème brûlée', value: 'dessert' },
]

function setup(options: Partial<Parameters<typeof useListbox<Command>>[0]> = {}) {
  return inScope(() => useListbox({ items: commands, ...options })).result
}

const labels = (list: readonly Command[]) => list.map((command) => command.label)

describe('matchScore', () => {
  it('ranks exact, prefix, word start, inside a word, then scattered', () => {
    const exact = matchScore('go', 'go')
    const prefix = matchScore('go', 'go to line')
    const word = matchScore('li', 'go to line')
    const inside = matchScore('in', 'go to line')
    const words = matchScore('line go', 'go to line')
    const scattered = matchScore('gtl', 'go to line', 'fuzzy')
    expect(exact).toBe(1)
    expect(exact).toBeGreaterThan(prefix)
    expect(prefix).toBeGreaterThan(word)
    expect(word).toBeGreaterThan(inside)
    expect(inside).toBeGreaterThan(words)
    expect(words).toBeGreaterThan(scattered)
    expect(scattered).toBeGreaterThan(0)
  })

  it('applies each filter mode', () => {
    expect(matchScore('to', 'go to line', 'startswith')).toBe(0)
    expect(matchScore('go', 'go to line', 'startswith')).toBeGreaterThan(0)
    expect(matchScore('gtl', 'go to line', 'contains')).toBe(0)
    expect(matchScore('zzz', 'go to line', 'fuzzy')).toBe(0)
    expect(matchScore('zzz', 'go to line', 'none')).toBe(1)
  })

  it('prefers tight runs and word starts in fuzzy mode', () => {
    expect(matchScore('gtl', 'go to line', 'fuzzy')).toBeGreaterThan(matchScore('gtl', 'gxtxxxxxl', 'fuzzy'))
  })

  it('normalizes case, accents and spacing', () => {
    expect(normalizeQuery('  Crème   Brûlée ')).toBe('creme brulee')
  })
})

describe('useListbox', () => {
  it('filters and ranks by the query, including keywords', () => {
    const listbox = setup()
    listbox.query.value = 'o'
    // Prefix first, then earlier matches; ties keep document order.
    expect(labels(listbox.filtered.value)).toEqual(['Open file', 'Toggle dark mode', 'Go to line', 'Close window'])
    listbox.query.value = 'pref'
    expect(labels(listbox.filtered.value)).toEqual(['Settings'])
    listbox.query.value = 'CREME'
    expect(labels(listbox.filtered.value)).toEqual(['Crème brûlée'])
    listbox.query.value = 'mode dark'
    expect(labels(listbox.filtered.value)).toEqual(['Toggle dark mode'])
    listbox.query.value = ''
    expect(listbox.filtered.value).toHaveLength(commands.length)
  })

  it('keeps document order when sorting is off, and every item with filter none', () => {
    const unsorted = setup({ sort: false })
    unsorted.query.value = 'o'
    expect(labels(unsorted.filtered.value)).toEqual(['Open file', 'Close window', 'Toggle dark mode', 'Go to line'])
    const remote = setup({ filter: 'none' })
    remote.query.value = 'zzz'
    expect(remote.filtered.value).toHaveLength(commands.length)
  })

  it('finds scattered characters only in fuzzy mode', () => {
    const fuzzy = setup({ filter: 'fuzzy' })
    fuzzy.query.value = 'tdm'
    expect(labels(fuzzy.filtered.value)).toEqual(['Toggle dark mode'])
    const startsWith = setup({ filter: 'startswith' })
    startsWith.query.value = 'dark'
    expect(startsWith.filtered.value).toEqual([])
  })

  it('moves the active option over enabled options, wrapping single steps', () => {
    const listbox = setup()
    expect(listbox.active.value).toBe(-1)
    listbox.move(1)
    expect(listbox.activeItem.value?.value).toBe('open')
    listbox.move(-1)
    expect(listbox.activeItem.value?.value).toBe('dessert')
    listbox.move(1)
    expect(listbox.activeItem.value?.value).toBe('open')
    listbox.highlight(2)
    listbox.move(1)
    // "Go to line" is disabled.
    expect(listbox.activeItem.value?.value).toBe('settings')
    listbox.first()
    expect(listbox.active.value).toBe(0)
    listbox.last()
    expect(listbox.active.value).toBe(5)
    listbox.move(10)
    expect(listbox.active.value).toBe(5)
    listbox.move(-10)
    expect(listbox.active.value).toBe(0)
  })

  it('does not wrap when loop is off', () => {
    const listbox = setup({ loop: false })
    listbox.last()
    listbox.move(1)
    expect(listbox.active.value).toBe(5)
  })

  it('activates the best match when the query changes, and keeps the active option across item changes', async () => {
    const items = ref([...commands])
    const listbox = inScope(() => useListbox({ items })).result
    listbox.query.value = 'set'
    expect(listbox.activeItem.value?.value).toBe('settings')
    listbox.query.value = ''
    expect(listbox.active.value).toBe(-1)
    listbox.highlight(commands[4]!)
    items.value = commands.slice(2)
    await nextTick()
    expect(listbox.activeItem.value?.value).toBe('settings')
    const manual = inScope(() => useListbox({ items: commands, autoHighlight: false })).result
    manual.query.value = 'set'
    expect(manual.active.value).toBe(-1)
  })

  it('selects one value, or several when multiple', () => {
    const multiple = ref(false)
    const listbox = setup({ multiple })
    const [open, close, theme, line] = commands
    listbox.select(open!)
    listbox.select(close!)
    expect(listbox.selected.value).toEqual(['close'])
    listbox.toggle(close!)
    expect(listbox.selected.value).toEqual([])
    listbox.select(line!)
    expect(listbox.selected.value).toEqual([])
    multiple.value = true
    listbox.select(open!)
    listbox.toggle(theme!)
    listbox.select(open!)
    expect(listbox.selected.value).toEqual(['open', 'theme'])
    expect(listbox.isSelected(theme!)).toBe(true)
    listbox.toggle(open!)
    expect(listbox.selected.value).toEqual(['theme'])
    listbox.clear()
    expect(listbox.selected.value).toEqual([])
  })

  it('reads labels, values, keywords and disabled state from option elements', () => {
    const options = [
      h('div', { role: 'option', 'data-value': 'fr' }, 'France'),
      h('div', { role: 'option', 'data-keywords': 'deutschland, allemagne' }, 'Germany'),
      h('div', { role: 'option', 'aria-disabled': 'true' }, 'Greece'),
    ]
    const listbox = inScope(() => useListbox({ items: options })).result
    listbox.query.value = 'deutsch'
    expect(listbox.filtered.value).toEqual([options[1]])
    listbox.select(options[0]!)
    listbox.select(options[2]!)
    expect(listbox.selected.value).toEqual(['fr'])
    listbox.query.value = 'g'
    expect(listbox.activeItem.value).toBe(options[1])
  })

  it('binds aria-activedescendant, ids and data-highlighted to the active option', async () => {
    const options = ['Red', 'Green', 'Blue'].map((color) => h('div', { role: 'option' }, color))
    const input = h('input', { role: 'combobox', 'aria-label': 'Color' })
    document.body.append(input, h('div', { role: 'listbox' }, ...options))
    const { result: listbox } = inApp(() => {
      const state = useListbox({ items: options })
      state.bindActiveDescendant(input)
      return state
    })
    listbox.move(1)
    await nextTick()
    const id = options[0]!.id
    expect(id).toMatch(/^probe-1-.+option-\d+$/)
    expect(input.getAttribute('aria-activedescendant')).toBe(id)
    expect(options[0]!.hasAttribute('data-highlighted')).toBe(true)
    listbox.move(1)
    await nextTick()
    expect(input.getAttribute('aria-activedescendant')).toBe(options[1]!.id)
    expect(options[0]!.hasAttribute('data-highlighted')).toBe(false)
    expect(options[1]!.hasAttribute('data-highlighted')).toBe(true)
    listbox.highlight(null)
    await nextTick()
    expect(input.hasAttribute('aria-activedescendant')).toBe(false)
    expect(options.some((option) => option.hasAttribute('data-highlighted'))).toBe(false)
  })

  it('clears aria-activedescendant on the old target when the target goes away', async () => {
    const options = ['A', 'B'].map((label) => h('div', { role: 'option' }, label))
    const input = h('input')
    document.body.append(input, h('div', { role: 'listbox' }, ...options))
    const target = ref<HTMLElement | null>(input)
    const { result: listbox } = inApp(() => {
      const state = useListbox({ items: options })
      state.bindActiveDescendant(target)
      return state
    })
    listbox.move(1)
    await nextTick()
    expect(input.hasAttribute('aria-activedescendant')).toBe(true)
    target.value = null
    await nextTick()
    expect(input.hasAttribute('aria-activedescendant')).toBe(false)
  })
})
