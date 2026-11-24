import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { shallowRef } from '../../../src/reactivity'
import { moveNode, useSortable, type SortableOptions, type SortableReorder } from '../../../src/controllers/sortable'
import { cleanup, h, inScope } from './harness'

afterEach(cleanup)

const text = (list: Element) =>
  [...list.children].filter((el) => !el.hasAttribute('data-dnd-placeholder')).map((el) => el.textContent?.trim())

function fixture(options: Partial<SortableOptions> = {}) {
  const items = ['Milk', 'Eggs', 'Bread'].map((name) => h('li', {}, h('button', { 'data-part': 'handle', 'aria-label': `Move ${name}` }), name))
  const list = h('ul', {}, ...items)
  document.body.append(list)
  const reorders: SortableReorder[] = []
  const { stop } = inScope(() =>
    useSortable(list, { items, handle: '[data-part=handle]', onReorder: (detail) => reorders.push(detail), ...options }),
  )
  const handle = (index: number) => items[index]?.querySelector('button') ?? null
  return { list, items, reorders, handle, stop }
}

/** Picks up the item whose handle has focus, and waits until the drag is live. */
async function pickUp(item: Element) {
  await userEvent.keyboard('{Enter}')
  await expect.poll(() => item.hasAttribute('data-dnd-dragging')).toBe(true)
}

describe('useSortable', () => {
  it('reorders with the keyboard and keeps the moved nodes (dom mode)', async () => {
    const { list, items, reorders, handle } = fixture()
    handle(0)?.focus()
    await pickUp(items[0] as Element)
    await userEvent.keyboard('{ArrowDown}')
    await expect.poll(() => text(list)).toEqual(['Eggs', 'Milk', 'Bread'])
    await userEvent.keyboard('{Enter}')
    await expect.poll(() => reorders.length).toBe(1)
    const [detail] = reorders
    expect(detail).toMatchObject({ item: items[0], from: 0, to: 1, source: list, target: list })
    expect(detail?.order).toEqual([items[1], items[0], items[2]])
    expect([...list.children]).toEqual([items[1], items[0], items[2]])
    await expect.poll(() => document.activeElement).toBe(handle(0))
  })

  it('restores the DOM and only reports in event mode', async () => {
    const { list, items, reorders, handle } = fixture({ mode: 'event' })
    handle(0)?.focus()
    await pickUp(items[0] as Element)
    await userEvent.keyboard('{ArrowDown}')
    await expect.poll(() => text(list)[0]).toBe('Eggs')
    await userEvent.keyboard('{Enter}')
    await expect.poll(() => reorders.length).toBe(1)
    expect(reorders[0]?.order).toEqual([items[1], items[0], items[2]])
    // The framework owns the DOM: it is back in its original order until the app renders the new one.
    expect([...list.children]).toEqual(items)
  })

  it('cancels with Escape', async () => {
    const { list, items, reorders, handle } = fixture()
    handle(1)?.focus()
    await pickUp(items[1] as Element)
    await userEvent.keyboard('{ArrowUp}')
    await expect.poll(() => text(list)[0]).toBe('Eggs')
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => [...list.children]).toEqual(items)
    expect(reorders).toEqual([])
  })

  it('announces pick-up and drop politely, with positions', async () => {
    const { items, handle } = fixture()
    // dnd-kit writes the handle's ARIA on the next frame.
    await expect.poll(() => handle(2)?.getAttribute('aria-describedby')).toMatch(/^sortable-instructions/)
    const described = handle(2)?.getAttribute('aria-describedby')
    expect(document.getElementById(described ?? '')?.textContent).toContain('press Space or Enter')
    handle(2)?.focus()
    await pickUp(items[2] as Element)
    // The shared live region (useLiveRegion), not the library's own.
    const region = () => document.querySelector('[role="status"][aria-live]:not([id^="sortable-announcement"])')
    await expect.poll(() => region()?.textContent).toBe('Picked up Bread. Position 3 of 3.')
    await userEvent.keyboard('{ArrowUp}')
    await userEvent.keyboard('{Enter}')
    await expect.poll(() => region()?.textContent).toBe('Bread dropped at position 2 of 3.')
  })

  it('follows the items ref and stops when disposed', async () => {
    const extra = h('li', {}, h('button', { 'data-part': 'handle', 'aria-label': 'Move Tea' }), 'Tea')
    const items = shallowRef<Element[]>([])
    const list = h('ul', {}, extra)
    document.body.append(list)
    const { stop } = inScope(() => useSortable(list, { items, handle: '[data-part=handle]' }))
    const handle = extra.querySelector('button')
    expect(handle?.hasAttribute('aria-describedby')).toBe(false)
    items.value = [extra]
    await expect.poll(() => handle?.hasAttribute('aria-describedby')).toBe(true)
    stop()
    handle?.focus()
    await userEvent.keyboard('{Enter}')
    expect(extra.hasAttribute('data-dnd-dragging')).toBe(false)
  })
})

describe('useSortable around the library', () => {
  it('lets onBeforeReorder refuse a drop, which then counts as a cancel', async () => {
    const said: string[] = []
    const refusals: SortableReorder[] = []
    const { list, items, reorders, handle } = fixture({
      onBeforeReorder: (detail) => {
        refusals.push(detail)
        return false
      },
      announcements: { cancel: (name, position, total) => (said.push(`cancel ${name} ${position}/${total}`), '') },
    })
    handle(0)?.focus()
    await pickUp(items[0] as Element)
    await userEvent.keyboard('{ArrowDown}')
    await expect.poll(() => text(list)).toEqual(['Eggs', 'Milk', 'Bread'])
    await userEvent.keyboard('{Enter}')
    await expect.poll(() => refusals.length).toBe(1)
    expect(refusals[0]).toMatchObject({ item: items[0], from: 0, to: 1, source: list, target: list })
    expect(refusals[0]?.order).toEqual([items[1], items[0], items[2]])
    await expect.poll(() => [...list.children]).toEqual(items)
    await expect.poll(() => said).toEqual(['cancel Milk 1/3'])
    expect(reorders).toEqual([])
  })

  it('gives announcements the item and both lists, and builds `over` after the move', async () => {
    const heard: { kind: string; position: number; total: number; source: Element; target: Element; item: Element }[] = []
    const record = (kind: string) => (_: string, position: number, total: number, context: { item: Element; sourceList: Element; targetList: Element }) => {
      heard.push({ kind, position, total, source: context.sourceList, target: context.targetList, item: context.item })
      return ''
    }
    const { list, items, handle } = fixture({
      announcements: { start: record('start'), over: record('over'), drop: record('drop') },
    })
    handle(0)?.focus()
    await pickUp(items[0] as Element)
    await userEvent.keyboard('{ArrowDown}')
    await expect.poll(() => heard.some((entry) => entry.kind === 'over'), { timeout: 3000 }).toBe(true)
    await userEvent.keyboard('{Enter}')
    await expect.poll(() => heard.map((entry) => entry.kind)).toEqual(['start', 'over', 'drop'])
    expect(heard[0]).toMatchObject({ position: 1, total: 3, item: items[0], source: list, target: list })
    // Built once the item moved: its new place.
    expect(heard[1]).toMatchObject({ position: 2, total: 3 })
    expect(heard[2]).toMatchObject({ position: 2, total: 3 })
  })

  it('names items without their handles, controls and hidden decoration', async () => {
    const heard: string[] = []
    const item = h(
      'li',
      {},
      h('button', { 'data-part': 'handle', 'aria-label': 'Drag' }, '⠿'),
      h('span', { 'aria-hidden': 'true' }, '★'),
      'Write docs',
      h('button', {}, 'Move up'),
    )
    const list = h('ul', {}, item)
    document.body.append(list)
    inScope(() =>
      useSortable(list, { items: [item], handle: '[data-part=handle]', announcements: { start: (name) => (heard.push(name), '') } }),
    )
    item.querySelector('button')?.focus()
    await pickUp(item)
    await expect.poll(() => heard).toEqual(['Write docs'])
    await userEvent.keyboard('{Escape}')
  })

  it('takes a custom itemName', async () => {
    const heard: string[] = []
    const { items, handle } = fixture({ itemName: (item) => `#${item.textContent?.trim()}`, announcements: { start: (name) => (heard.push(name), '') } })
    handle(1)?.focus()
    await pickUp(items[1] as Element)
    await expect.poll(() => heard).toEqual(['#Eggs'])
    await userEvent.keyboard('{Escape}')
  })

  it('reports the drag status and how it started, and keeps focus on the grip', async () => {
    const items = ['Milk', 'Eggs', 'Bread'].map((name) => h('li', {}, h('button', { 'data-part': 'handle', 'aria-label': `Move ${name}` }), name))
    const list = h('ul', {}, ...items)
    document.body.append(list)
    const { result } = inScope(() => useSortable(list, { items, handle: '[data-part=handle]' }))
    expect(result.drag.value.status).toBe('idle')
    const grip = items[0]?.querySelector('button')
    grip?.focus()
    await pickUp(items[0] as Element)
    await expect.poll(() => result.drag.value).toMatchObject({ status: 'dragging', modality: 'keyboard', item: items[0], list })
    await userEvent.keyboard('{ArrowDown}')
    await expect.poll(() => text(list)[1]).toBe('Milk')
    // The library moved the item with a plain insert: focus is back on the grip.
    await expect.poll(() => document.activeElement).toBe(grip)
    await userEvent.keyboard('{Enter}')
    await expect.poll(() => result.drag.value.status).toBe('idle')
  })

  it('keeps grips plain buttons at rest: no aria-pressed="false", no aria-grabbed', async () => {
    const { handle } = fixture()
    await expect.poll(() => handle(0)?.getAttribute('aria-describedby')).toMatch(/^sortable-instructions/)
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    expect(handle(0)?.hasAttribute('aria-grabbed')).toBe(false)
    expect(handle(0)?.hasAttribute('aria-pressed')).toBe(false)
  })

  it('leaves an author toggle button inside an item alone', async () => {
    const toggle = h('button', { 'aria-pressed': 'true' }, 'Star')
    const item = h('li', {}, h('button', { 'data-part': 'handle', 'aria-label': 'Move Milk' }), 'Milk', toggle)
    const list = h('ul', {}, item)
    document.body.append(list)
    inScope(() => useSortable(list, { items: [item], handle: '[data-part=handle]' }))
    toggle.setAttribute('aria-pressed', 'false')
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    expect(toggle.getAttribute('aria-pressed')).toBe('false')
  })

  it('never injects a <style> element: the feedback rules are an adopted sheet', async () => {
    const { items, handle } = fixture()
    handle(0)?.focus()
    await pickUp(items[0] as Element)
    expect([...document.querySelectorAll('style')].filter((style) => style.textContent?.includes('dnd'))).toHaveLength(0)
    const rules = document.adoptedStyleSheets.flatMap((sheet) => [...sheet.cssRules].map((rule) => rule.cssText)).join('\n')
    expect(rules).toContain('data-dnd-dragging')
    expect(getComputedStyle(items[0] as Element).position).toBe('fixed')
    await userEvent.keyboard('{Escape}')
  })

  it('follows reactive options without starting over', async () => {
    const handleSelector = shallowRef<string | undefined>('[data-part=handle]')
    const items = ['Milk', 'Eggs'].map((name) => h('li', { tabindex: '0' }, h('button', { 'data-part': 'handle', 'aria-label': `Move ${name}` }), name))
    const list = h('div', {}, ...items)
    document.body.append(list)
    inScope(() => useSortable(list, { items, handle: handleSelector }))
    const grip = items[0]?.querySelector('button')
    await expect.poll(() => grip?.hasAttribute('aria-describedby')).toBe(true)
    handleSelector.value = undefined
    // The item itself is the activator now.
    await expect.poll(() => items[0]?.hasAttribute('aria-describedby')).toBe(true)
  })
})

describe('useSortable between lists', () => {
  function board() {
    const make = (names: string[]) => names.map((name) => h('li', {}, h('button', { 'data-part': 'handle', 'aria-label': `Move ${name}` }), name))
    const todo = make(['Milk', 'Eggs'])
    const done = make(['Bread'])
    const a = h('ul', {}, ...todo)
    const b = h('ul', {}, ...done)
    document.body.append(a, b)
    const said: string[] = []
    const announcements = {
      cancel: (name: string, position: number, total: number, context: { sourceList: Element }) =>
        (said.push(`cancel ${name} ${position}/${total} ${context.sourceList === a ? 'a' : 'b'}`), ''),
    }
    inScope(() => useSortable(a, { items: todo, handle: '[data-part=handle]', group: 'board', announcements }))
    inScope(() => useSortable(b, { items: done, handle: '[data-part=handle]', group: 'board', announcements }))
    return { a, b, todo, done, said }
  }

  it('puts an item canceled over another list back in its own list, and counts it there', async () => {
    const { a, b, todo, said } = board()
    const grip = todo[1]?.querySelector('button')
    grip?.focus()
    await pickUp(todo[1] as Element)
    // Down past the end of the first list: into the second.
    await userEvent.keyboard('{ArrowDown}')
    await expect.poll(() => b.contains(todo[1] as Element), { timeout: 3000 }).toBe(true)
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => [...a.children].filter((el) => !el.hasAttribute('data-dnd-placeholder'))).toEqual(todo)
    expect(text(b)).toEqual(['Bread'])
    await expect.poll(() => said).toEqual(['cancel Eggs 2/2 a'])
  })
})

describe('moveNode', () => {
  it('moves a focused node without losing focus where moveBefore() exists', () => {
    const button = h('button', {}, 'Focused')
    const first = h('li', {}, button)
    const second = h('li', {}, 'Second')
    const list = h('ul', {}, first, second)
    document.body.append(list)
    button.focus()
    moveNode(list, first, null)
    expect([...list.children]).toEqual([second, first])
    if ('moveBefore' in Element.prototype) expect(document.activeElement).toBe(button)
  })
})
