import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { shallowRef } from 'vue'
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
    const region = () => document.querySelector('[aria-live]')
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
