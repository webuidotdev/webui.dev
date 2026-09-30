// Browser-mode tests (Vitest + Playwright: Chromium, Firefox, WebKit, plus the polyfill project,
// where moveBefore() is removed). Tests never import skins: behavior and accessibility must work
// without CSS. docs/specs/sortable-list.md lists what they cover.
import { beforeAll, describe, expect, test } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { expectNoA11yViolations } from '@ui/test/axe'
import { drag } from '@ui/test/gestures'
import { fixture, nextFrame, oneEvent, render } from '@ui/test/fixture'
import type { SortableList } from './schema'

type List = InstanceType<typeof SortableList>
type Detail = {
  item: Element
  value: string
  from: number
  to: number
  fromList: Element
  toList: Element
  order: string[]
  items: Element[]
  reason: string
}

const row = (value: string, label: string) =>
  `<li data-value="${value}"><button type="button" data-part="handle" aria-label="Move ${label}">⠿</button> <span>${label}</span></li>`

const tasks = (attributes = '') => `
  <sortable-list name="priority" aria-label="Tasks" ${attributes}>
    <ul>
      ${row('docs', 'Write docs')}
      ${row('ship', 'Ship v1')}
      ${row('party', 'Launch party')}
    </ul>
  </sortable-list>
`

const values = (list: Element) => [...list.querySelectorAll(':scope li:not([data-dnd-placeholder])')].map((li) => li.getAttribute('data-value'))
const handle = (root: ParentNode, value: string) => root.querySelector<HTMLButtonElement>(`li[data-value="${value}"] [data-part="handle"]`)!

/** Waits until the element's behavior is mounted: the drag controller has named the handles. */
async function ready(element: Element) {
  await expect.poll(() => element.querySelector('[data-part="handle"]')?.getAttribute('aria-describedby') ?? '').toMatch(/sortable-instructions/)
}

/** Focuses a handle and picks its item up with the keyboard. */
async function pickUp(button: HTMLElement) {
  button.focus()
  await userEvent.keyboard('{Enter}')
  await expect.poll(() => button.closest('[data-value]')?.hasAttribute('data-dnd-dragging')).toBe(true)
}

/**
 * The shared polite live region (useLiveRegion), which carries the drag announcements too. The drag
 * and drop library's own region stays empty: it sits in <body>, which a modal dialog makes inert.
 */
const dragRegion = () => document.querySelector('[role="status"]:not([id^="sortable-announcement"])')

// Runs first: the element is still undefined here, so this checks the upgrade path.
describe('before definition', () => {
  test('keeps properties set before upgrade', async () => {
    const element = fixture(tasks())
    Object.assign(element, { group: 'board', mode: 'event', orientation: 'horizontal', disabled: true })

    await import('./define')

    const list = element as List
    expect(customElements.get('sortable-list')).toBeDefined()
    expect(list.group).toBe('board')
    expect(list.mode).toBe('event')
    expect(list.orientation).toBe('horizontal')
    expect(list.disabled).toBe(true)
    await expect.element(element).toHaveAttribute('orientation', 'horizontal')
    await expect.element(element).toHaveAttribute('disabled')
  })
})

describe('sortable-list', () => {
  beforeAll(async () => {
    await import('./define')
  })

  test('reflects attributes and properties', async () => {
    const list = fixture<List>(tasks())
    expect(list.mode).toBe('dom')
    expect(list.orientation).toBe('vertical')
    expect(list.name).toBe('priority')

    list.setAttribute('group', 'board')
    list.setAttribute('handle', '.grip')
    list.setAttribute('mode', 'event')
    expect(list.group).toBe('board')
    expect(list.handle).toBe('.grip')
    expect(list.mode).toBe('event')

    list.orientation = 'grid'
    await expect.element(list).toHaveAttribute('orientation', 'grid')
    list.disabled = true
    await expect.element(list).toHaveAttribute('disabled')
    expect(list.type).toBe('sortable-list')
  })

  test('keyboard: Space or Enter picks up, arrows move, Enter drops, and every step is announced', async () => {
    const { element } = render(tasks())
    await ready(element)
    const reorders: Detail[] = []
    const events: string[] = []
    element.addEventListener('reorder', (event) => reorders.push((event as CustomEvent<Detail>).detail))
    for (const type of ['reorder', 'input', 'change']) element.addEventListener(type, (event) => events.push(`${type}:${event.bubbles}`))
    // At rest a grip is a plain button, not a toggle.
    await expect.poll(() => handle(element, 'ship').hasAttribute('aria-pressed')).toBe(false)
    expect(handle(element, 'ship').hasAttribute('aria-grabbed')).toBe(false)

    await pickUp(handle(element, 'docs'))
    await expect.poll(() => dragRegion()?.textContent).toBe('Picked up Write docs. Position 1 of 3.')
    expect(element.matches(':state(dragging)')).toBe(true)
    expect(element.matches(':state(instant)')).toBe(true)
    await expect.element(handle(element, 'docs')).toHaveAttribute('aria-pressed', 'true')
    expect(handle(element, 'docs').hasAttribute('aria-grabbed')).toBe(false)

    await userEvent.keyboard('{ArrowDown}')
    await expect.poll(() => values(element)).toEqual(['ship', 'docs', 'party'])
    // The carried grip keeps focus, and its neighbours jump instead of sliding.
    await expect.poll(() => document.activeElement).toBe(handle(element, 'docs'))
    const ship = element.querySelector('li[data-value="ship"]:not([data-dnd-placeholder])')!
    for (let frame = 0; frame < 6; frame++) {
      expect(getComputedStyle(ship).translate).toBe('none')
      await nextFrame()
    }
    await userEvent.keyboard('{ArrowDown}')
    await expect.poll(() => values(element)).toEqual(['ship', 'party', 'docs'])
    await userEvent.keyboard('{Enter}')

    await expect.poll(() => reorders.length).toBe(1)
    await expect.poll(() => dragRegion()?.textContent).toBe('Write docs dropped at position 3 of 3.')
    expect(reorders[0]).toMatchObject({ value: 'docs', from: 0, to: 2, fromList: element, toList: element, order: ['ship', 'party', 'docs'], reason: 'drag' })
    expect(values(element)).toEqual(['ship', 'party', 'docs'])
    // Like a native control: input and change follow reorder.
    expect(events).toEqual(['reorder:true', 'input:true', 'change:true'])
    expect((element as List).value).toEqual(['ship', 'party', 'docs'])
    await expect.poll(() => element.matches(':state(dragging)')).toBe(false)
    expect(element.matches(':state(instant)')).toBe(false)
    await expect.poll(() => document.activeElement).toBe(handle(element, 'docs'))
    await expect.poll(() => handle(element, 'docs').hasAttribute('aria-pressed')).toBe(false)
  })

  test('announces drags inside a modal dialog, where the rest of the page is inert', async () => {
    const { element } = render(`<dialog>${tasks()}</dialog>`)
    const dialog = element as unknown as HTMLDialogElement
    const list = dialog.querySelector('sortable-list')!
    dialog.showModal()
    await ready(list)
    await pickUp(handle(list, 'ship'))
    await expect.poll(() => dragRegion()?.textContent).toBe('Picked up Ship v1. Position 2 of 3.')
    expect(dialog.contains(dragRegion())).toBe(true)
    await userEvent.keyboard('{ArrowUp}')
    await expect.poll(() => values(list)).toEqual(['ship', 'docs', 'party'])
    await userEvent.keyboard('{Enter}')
    await expect.poll(() => dragRegion()?.textContent).toBe('Ship v1 dropped at position 1 of 3.')
    expect(dialog.contains(dragRegion())).toBe(true)
    expect(dialog.open).toBe(true)
    dialog.close()
  })

  test('Space picks up too; Escape cancels and restores the original order', async () => {
    const { element } = render(tasks())
    await ready(element)
    const reorders: Event[] = []
    element.addEventListener('reorder', (event) => reorders.push(event))

    const button = handle(element, 'ship')
    button.focus()
    await userEvent.keyboard(' ')
    await expect.poll(() => button.closest('li')?.hasAttribute('data-dnd-dragging')).toBe(true)
    await userEvent.keyboard('{ArrowUp}')
    await expect.poll(() => values(element)).toEqual(['ship', 'docs', 'party'])
    await userEvent.keyboard('{Escape}')

    await expect.poll(() => values(element)).toEqual(['docs', 'ship', 'party'])
    await expect.poll(() => dragRegion()?.textContent).toBe('Movement canceled. Ship v1 returned to position 2 of 3.')
    await expect.poll(() => element.matches(':state(dragging)')).toBe(false)
    expect(reorders).toHaveLength(0)
  })

  test('pointer: dragging a handle with steps reorders, and a whole item drags without handles', async () => {
    const { element } = render(tasks())
    await ready(element)
    const reordered = oneEvent<CustomEvent<Detail>>(element, 'reorder', { timeout: 4000 })
    const rowHeight = handle(element, 'docs').closest('li')!.getBoundingClientRect().height

    await drag(handle(element, 'docs'), { dy: rowHeight * 2.2, steps: 16, duration: 240, settle: 60 })

    const { detail } = await reordered
    expect(detail).toMatchObject({ value: 'docs', from: 0, to: 2, order: ['ship', 'party', 'docs'] })
    expect(values(element)).toEqual(['ship', 'party', 'docs'])

    const plain = render(`
      <sortable-list aria-label="Plain">
        <div data-part="items"><div data-value="a">Alpha</div><div data-value="b">Bravo</div><div data-value="c">Charlie</div></div>
      </sortable-list>
    `).element
    await expect.poll(() => plain.querySelector('[data-value]')?.getAttribute('tabindex')).toBe('0')
    const moved = oneEvent<CustomEvent<Detail>>(plain, 'reorder', { timeout: 4000 })
    const second = plain.querySelector<HTMLElement>('[data-value="b"]')!
    await drag(second, { dy: -second.getBoundingClientRect().height * 1.2, steps: 16, duration: 240, hold: 250, settle: 60 })
    expect((await moved).detail.order).toEqual(['b', 'a', 'c'])
  })

  test('mode="event" puts the DOM back and only reports the new order', async () => {
    const { element } = render(tasks('mode="event"'))
    await ready(element)
    const before = [...element.querySelectorAll('li')]
    const reordered = oneEvent<CustomEvent<Detail>>(element, 'reorder', { timeout: 4000 })

    await pickUp(handle(element, 'party'))
    await userEvent.keyboard('{ArrowUp}')
    await expect.poll(() => values(element)).toEqual(['docs', 'party', 'ship'])
    await userEvent.keyboard('{Enter}')

    const { detail } = await reordered
    expect(detail.order).toEqual(['docs', 'party', 'ship'])
    expect(detail.items).toEqual([before[0], before[2], before[1]])
    await expect.poll(() => [...element.querySelectorAll('li')]).toEqual(before)
    // The form value follows the DOM, which the framework owns.
    const form = document.createElement('form')
    element.before(form)
    form.append(element)
    await expect.poll(() => new FormData(form).getAll('priority')).toEqual(['docs', 'ship', 'party'])

    // A framework renders the new order; the element follows it.
    const list = element.querySelector('ul')!
    list.append(before[1]!)
    await expect.poll(() => new FormData(form).getAll('priority')).toEqual(['docs', 'party', 'ship'])
  })

  test('lists of one group exchange items with the keyboard, named in the announcements', async () => {
    const { container } = render(`
      <div style="display: flex; gap: 40px">
        <sortable-list id="todo" group="board" aria-label="To do">
          <ul>${row('a', 'Alpha')}${row('b', 'Bravo')}</ul>
        </sortable-list>
        <sortable-list id="done" group="board" aria-label="Done">
          <ul>${row('c', 'Charlie')}</ul>
        </sortable-list>
      </div>
    `)
    const todo = container.querySelector<List>('#todo')!
    const done = container.querySelector<List>('#done')!
    await ready(todo)
    await ready(done)
    const events: [string, string, Detail][] = []
    for (const list of [todo, done]) {
      for (const type of ['beforereorder', 'reorder']) {
        list.addEventListener(type, (event) => events.push([type, list.id, (event as CustomEvent<Detail>).detail]))
      }
    }

    await pickUp(handle(todo, 'b'))
    await expect.poll(() => dragRegion()?.textContent).toBe('Picked up Bravo. Position 2 of 2 in To do.')
    expect(todo.matches(':state(dragging)')).toBe(true)
    expect(done.matches(':state(dragging)')).toBe(true)
    expect(todo.matches(':state(over)')).toBe(true)
    await userEvent.keyboard('{ArrowRight}')
    await expect.poll(() => values(done)).toContain('b')
    await expect.poll(() => done.matches(':state(over)')).toBe(true)
    expect(todo.matches(':state(over)')).toBe(false)
    await expect.poll(() => dragRegion()?.textContent, { timeout: 2000 }).toMatch(/^Bravo moved to position \d of 2 in Done\.$/)
    await userEvent.keyboard('{Enter}')

    await expect.poll(() => events.filter(([type]) => type === 'reorder').length).toBe(2)
    expect(events.map(([type, id]) => `${type}:${id}`)).toEqual(['beforereorder:todo', 'beforereorder:done', 'reorder:todo', 'reorder:done'])
    const [, , detail] = events.find(([type, id]) => type === 'reorder' && id === 'done')!
    expect(detail).toMatchObject({ value: 'b', from: 1, fromList: todo, toList: done })
    expect(detail.order).toEqual(values(done))
    expect(events.find(([type, id]) => type === 'reorder' && id === 'todo')![2].order).toEqual(['a'])
    await expect.poll(() => dragRegion()?.textContent).toMatch(/^Bravo dropped at position \d of 2 in Done\.$/)
    expect(values(todo)).toEqual(['a'])

    // Escape after crossing back names the list the item returns to.
    await expect.poll(() => done.matches(':state(dragging)')).toBe(false)
    await pickUp(handle(done, 'b'))
    await userEvent.keyboard('{ArrowLeft}')
    await expect.poll(() => values(todo)).toContain('b')
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => dragRegion()?.textContent).toMatch(/^Movement canceled\. Bravo returned to position \d of 2 in Done\.$/)
    await expect.poll(() => values(done)).toContain('b')
    expect(values(todo)).toEqual(['a'])
  })

  test('an empty list of the group takes items', async () => {
    const { container } = render(`
      <div style="display: flex; gap: 40px">
        <sortable-list id="from" group="empty-board" aria-label="Backlog"><ul>${row('a', 'Alpha')}</ul></sortable-list>
        <sortable-list id="to" group="empty-board" aria-label="Doing"><ul style="min-block-size: 80px; min-inline-size: 120px"></ul></sortable-list>
      </div>
    `)
    const from = container.querySelector<List>('#from')!
    const to = container.querySelector<List>('#to')!
    await ready(from)
    expect(to.matches(':state(empty)')).toBe(true)
    const reordered = oneEvent<CustomEvent<Detail>>(to, 'reorder', { timeout: 4000 })

    await pickUp(handle(from, 'a'))
    await userEvent.keyboard('{ArrowRight}')
    await expect.poll(() => values(to)).toEqual(['a'])
    await userEvent.keyboard('{Enter}')

    expect((await reordered).detail).toMatchObject({ value: 'a', from: 0, to: 0, order: ['a'] })
    await expect.poll(() => from.matches(':state(empty)')).toBe(true)
    expect(to.matches(':state(empty)')).toBe(false)
  })

  test('--move: up, down, start and end from buttons in the items, with focus kept and edges disabled', async () => {
    const moveRow = (value: string, label: string) => `
      <li data-value="${value}">
        <span>${label}</span>
        <button type="button" commandfor="moves" command="--move" data-to="up" aria-label="Move ${label} up">↑</button>
        <button type="button" commandfor="moves" command="--move" data-to="down" aria-label="Move ${label} down">↓</button>
      </li>`
    const { element } = render(`
      <sortable-list id="moves" name="order" aria-label="Moves">
        <ul>${moveRow('a', 'Alpha')}${moveRow('b', 'Bravo')}${moveRow('c', 'Charlie')}</ul>
      </sortable-list>
      <button type="button" commandfor="moves" command="--move" data-value="c" data-to="start">Charlie first</button>
      <button type="button" commandfor="moves" command="--move" data-value="c" data-to="end">Charlie last</button>
    `)
    const up = (value: string) => element.querySelector<HTMLButtonElement>(`li[data-value="${value}"] [data-to="up"]`)!
    const down = (value: string) => element.querySelector<HTMLButtonElement>(`li[data-value="${value}"] [data-to="down"]`)!
    await expect.element(up('a')).toHaveAttribute('aria-disabled', 'true')
    await expect.element(down('c')).toHaveAttribute('aria-disabled', 'true')
    expect(down('a').hasAttribute('aria-disabled')).toBe(false)
    const reorders: Detail[] = []
    element.addEventListener('reorder', (event) => reorders.push((event as CustomEvent<Detail>).detail))

    // Keyboard on the button: the move lands, focus stays on the button that moved with its item.
    up('b').focus()
    await userEvent.keyboard('{Enter}')
    await expect.poll(() => values(element)).toEqual(['b', 'a', 'c'])
    expect(document.activeElement).toBe(up('b'))
    expect(reorders.at(-1)).toMatchObject({ value: 'b', from: 1, to: 0, order: ['b', 'a', 'c'], reason: 'command' })
    await expect.element(up('b')).toHaveAttribute('aria-disabled', 'true')
    expect(up('a').hasAttribute('aria-disabled')).toBe(false)
    await expect.poll(() => dragRegion()?.textContent).toBe('Bravo moved to position 1 of 3.')

    // A disabled move button does nothing.
    await userEvent.keyboard('{Enter}')
    expect(values(element)).toEqual(['b', 'a', 'c'])
    expect(reorders).toHaveLength(1)

    await userEvent.click(page.getByRole('button', { name: 'Charlie first' }))
    await expect.poll(() => values(element)).toEqual(['c', 'b', 'a'])
    await userEvent.click(down('c'))
    await expect.poll(() => values(element)).toEqual(['b', 'c', 'a'])
    await userEvent.click(page.getByRole('button', { name: 'Charlie last' }))
    await expect.poll(() => values(element)).toEqual(['b', 'a', 'c'])
    expect(reorders.map((detail) => detail.to)).toEqual([0, 0, 1, 2])
  })

  test('--move keeps focus on the moved control, through moveBefore() or by giving it back', async () => {
    const { element } = render(`
      <sortable-list id="focus-list" aria-label="Focus">
        <ul>
          <li data-value="a">Alpha <button type="button" commandfor="focus-list" command="--move" data-to="end">Move Alpha to the end</button></li>
          <li data-value="b">Bravo</li>
          <li data-value="c">Charlie</li>
        </ul>
      </sortable-list>
    `)
    const button = element.querySelector('button')!
    await expect.poll(() => button.hasAttribute('aria-disabled')).toBe(false)
    button.focus()
    const focusouts: Event[] = []
    button.addEventListener('focusout', (event) => focusouts.push(event))

    await userEvent.keyboard('{Enter}')

    await expect.poll(() => values(element)).toEqual(['b', 'c', 'a'])
    expect(document.activeElement).toBe(button)
    // moveBefore() moves the node atomically, so it never even loses focus.
    if ('moveBefore' in Element.prototype) expect(focusouts).toHaveLength(0)
  })

  test('--move with data-list moves an item into another list of the group', async () => {
    const { container } = render(`
      <sortable-list id="backlog" group="plan" aria-label="Backlog">
        <ul>
          <li data-value="a">Alpha <button type="button" commandfor="backlog" command="--move" data-list="next" aria-label="Move Alpha to Next">→</button></li>
          <li data-value="b">Bravo</li>
        </ul>
      </sortable-list>
      <sortable-list id="next" group="plan" aria-label="Next"><ul><li data-value="c">Charlie</li></ul></sortable-list>
      <sortable-list id="elsewhere" group="other" aria-label="Elsewhere"><ul><li data-value="d">Delta</li></ul></sortable-list>
      <button type="button" commandfor="backlog" command="--move" data-value="b" data-list="next" data-to="start">Bravo to the top of Next</button>
      <button type="button" commandfor="backlog" command="--move" data-value="b" data-list="elsewhere">Bravo elsewhere</button>
    `)
    const backlog = container.querySelector<List>('#backlog')!
    const next = container.querySelector<List>('#next')!
    const elsewhere = container.querySelector<List>('#elsewhere')!
    const reorders: string[] = []
    for (const list of [backlog, next]) list.addEventListener('reorder', () => reorders.push(list.id))
    const move = page.getByRole('button', { name: 'Move Alpha to Next' })
    await expect.element(move).not.toHaveAttribute('aria-disabled')

    await userEvent.click(move)
    await expect.poll(() => values(next)).toEqual(['c', 'a'])
    expect(values(backlog)).toEqual(['b'])
    expect(reorders).toEqual(['backlog', 'next'])
    await expect.poll(() => dragRegion()?.textContent).toBe('Alpha moved to position 2 of 2 in Next.')

    await userEvent.click(page.getByRole('button', { name: 'Bravo to the top of Next' }))
    await expect.poll(() => values(next)).toEqual(['b', 'c', 'a'])
    expect(backlog.matches(':state(empty)')).toBe(true)

    // Lists of another group never take the items.
    await expect.element(page.getByRole('button', { name: 'Bravo elsewhere' })).toHaveAttribute('aria-disabled', 'true')
    expect(values(elsewhere)).toEqual(['d'])
  })

  test('beforereorder can refuse a drop or a move; the item goes back', async () => {
    const { element } = render(`
      ${tasks('id="veto"')}
      <button type="button" commandfor="veto" command="--move" data-value="docs" data-to="end">Docs last</button>
    `)
    await ready(element)
    const seen: Detail[] = []
    const reorders: Event[] = []
    element.addEventListener('beforereorder', (event) => {
      seen.push((event as CustomEvent<Detail>).detail)
      expect(event.cancelable).toBe(true)
      expect(event.bubbles).toBe(true)
      event.preventDefault()
    })
    element.addEventListener('reorder', (event) => reorders.push(event))

    await pickUp(handle(element, 'docs'))
    await userEvent.keyboard('{ArrowDown}')
    await userEvent.keyboard('{Enter}')
    await expect.poll(() => seen.length).toBe(1)
    expect(seen[0]).toMatchObject({ value: 'docs', from: 0, to: 1, order: ['ship', 'docs', 'party'], reason: 'drag' })
    await expect.poll(() => values(element)).toEqual(['docs', 'ship', 'party'])

    await userEvent.click(page.getByRole('button', { name: 'Docs last' }))
    await expect.poll(() => seen.length).toBe(2)
    expect(seen[1]).toMatchObject({ from: 0, to: 2, reason: 'command' })
    expect(values(element)).toEqual(['docs', 'ship', 'party'])
    expect(reorders).toHaveLength(0)
  })

  test('form value: the ordered data-values under name; reset restores the first order', async () => {
    const { element } = render(`
      <form>
        ${tasks('id="form-list"')}
        <button type="reset">Reset</button>
      </form>
    `)
    const form = element as unknown as HTMLFormElement
    const list = form.querySelector<List>('sortable-list')!
    await expect.poll(() => new FormData(form).getAll('priority')).toEqual(['docs', 'ship', 'party'])
    expect(list.form).toBe(form)
    expect(list.willValidate).toBe(true)

    const button = document.createElement('button')
    Object.assign(button, { type: 'button', textContent: 'Party first' })
    button.setAttribute('commandfor', 'form-list')
    button.setAttribute('command', '--move')
    button.dataset.value = 'party'
    button.dataset.to = 'start'
    form.append(button)
    let seen: FormDataEntryValue[] = []
    list.addEventListener('reorder', () => (seen = new FormData(form).getAll('priority')), { once: true })
    await userEvent.click(button)
    await expect.poll(() => new FormData(form).getAll('priority')).toEqual(['party', 'docs', 'ship'])
    // reorder listeners already read the new value.
    expect(seen).toEqual(['party', 'docs', 'ship'])

    list.name = 'rank'
    await expect.poll(() => new FormData(form).getAll('rank')).toEqual(['party', 'docs', 'ship'])
    expect(new FormData(form).getAll('priority')).toEqual([])

    form.reset()
    await expect.poll(() => values(list)).toEqual(['docs', 'ship', 'party'])
    await expect.poll(() => new FormData(form).getAll('rank')).toEqual(['docs', 'ship', 'party'])

    // The first order survives the element leaving the page and coming back.
    await userEvent.click(button)
    await expect.poll(() => values(list)).toEqual(['party', 'docs', 'ship'])
    list.remove()
    await nextFrame()
    await nextFrame()
    form.prepend(list)
    await ready(list)
    form.reset()
    await expect.poll(() => values(list)).toEqual(['docs', 'ship', 'party'])
  })

  test('form reset in a group brings every item home, whichever way it moved', async () => {
    const { element } = render(`
      <form>
        <sortable-list id="reset-a" name="a" group="reset" aria-label="A"><ul>${row('a1', 'A one')}${row('a2', 'A two')}</ul></sortable-list>
        <sortable-list id="reset-b" name="b" group="reset" aria-label="B"><ul>${row('b1', 'B one')}</ul></sortable-list>
        <button type="button" commandfor="reset-a" command="--move" data-value="a1" data-list="reset-b">A one to B</button>
        <button type="button" commandfor="reset-b" command="--move" data-value="b1" data-list="reset-a">B one to A</button>
      </form>
    `)
    const form = element as unknown as HTMLFormElement
    const [a, b] = [...form.querySelectorAll<List>('sortable-list')] as [List, List]
    await ready(a)
    await ready(b)

    // Forward in the document: from the first list to the second.
    await userEvent.click(page.getByRole('button', { name: 'A one to B' }))
    await expect.poll(() => values(b)).toEqual(['b1', 'a1'])
    form.reset()
    await expect.poll(() => [values(a), values(b)]).toEqual([['a1', 'a2'], ['b1']])
    await expect.poll(() => [new FormData(form).getAll('a'), new FormData(form).getAll('b')]).toEqual([['a1', 'a2'], ['b1']])

    // Backward: from the second list to the first.
    await expect.element(page.getByRole('button', { name: 'B one to A' })).not.toHaveAttribute('aria-disabled')
    await userEvent.click(page.getByRole('button', { name: 'B one to A' }))
    await expect.poll(() => values(a)).toEqual(['a1', 'a2', 'b1'])
    form.reset()
    await expect.poll(() => [values(a), values(b)]).toEqual([['a1', 'a2'], ['b1']])
  })

  test('disabled, or inside a disabled fieldset: nothing drags or moves, and the list leaves the form data', async () => {
    const { element } = render(`
      <form>
        <fieldset>${tasks('id="off"')}</fieldset>
        <button type="button" commandfor="off" command="--move" data-value="docs" data-to="end">Docs last</button>
      </form>
    `)
    const form = element as unknown as HTMLFormElement
    const list = form.querySelector<List>('sortable-list')!
    const fieldset = form.querySelector('fieldset')!
    await ready(list)

    list.disabled = true
    await expect.poll(() => list.matches(':state(disabled)')).toBe(true)
    expect(list.matches(':disabled')).toBe(true)
    await expect.element(handle(list, 'docs')).toHaveAttribute('aria-disabled', 'true')
    await expect.element(page.getByRole('button', { name: 'Docs last' })).toHaveAttribute('aria-disabled', 'true')
    expect(new FormData(form).getAll('priority')).toEqual([])
    handle(list, 'docs').focus()
    await userEvent.keyboard('{Enter}')
    await nextFrame()
    expect(handle(list, 'docs').closest('li')?.hasAttribute('data-dnd-dragging')).toBe(false)
    // aria-disabled keeps the button focusable and clickable (Playwright refuses to click it): dispatch.
    form.querySelector<HTMLButtonElement>('[command="--move"]')!.click()
    await nextFrame()
    expect(values(list)).toEqual(['docs', 'ship', 'party'])

    list.disabled = false
    await expect.poll(() => list.matches(':state(disabled)')).toBe(false)
    fieldset.disabled = true
    await expect.poll(() => list.matches(':state(disabled)')).toBe(true)
    await expect.element(handle(list, 'docs')).toHaveAttribute('aria-disabled', 'true')
    fieldset.disabled = false
    await expect.poll(() => list.matches(':state(disabled)')).toBe(false)
    await expect.element(handle(list, 'docs')).toHaveAttribute('aria-disabled', 'false')
  })

  test('names unnamed handles after their item, and takes localized strings by lang', async () => {
    const { element } = render(`
      <sortable-list lang="de" aria-label="Aufgaben" announcements='{"de": {"start": "{item} aufgenommen. Position {position} von {total}.", "handle": "{item} verschieben"}, "fr": {"start": "{item} saisi."}}'>
        <ul>
          <li data-value="a"><button type="button" data-part="handle">⠿</button> Tee kochen <button type="button">Löschen</button></li>
          <li data-value="b"><button type="button" data-part="handle">⠿</button> Brot backen</li>
          <li data-value="c"><button type="button" data-part="handle"></button><strong style="display: block">Salat</strong><small style="display: block">10 Minuten</small></li>
        </ul>
      </sortable-list>
    `)
    const first = element.querySelector<HTMLButtonElement>('[data-part="handle"]')!
    await expect.element(first).toHaveAccessibleName('Tee kochen verschieben')
    // Blocks separate words in the name.
    await expect.element(element.querySelector<HTMLElement>('li[data-value="c"] [data-part="handle"]')!).toHaveAccessibleName('Salat 10 Minuten verschieben')
    await expect.element(first).toHaveRole('button')
    await ready(element)
    await expect.element(first).toHaveAccessibleDescription(/press Space or Enter/)

    await pickUp(first)
    await expect.poll(() => dragRegion()?.textContent).toBe('Tee kochen aufgenommen. Position 1 von 3.')
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => element.matches(':state(dragging)')).toBe(false)

    // A name someone gives the handle later is theirs: the element stops managing it.
    first.setAttribute('aria-label', 'Tee verschieben')
    element.querySelector('ul')!.append(element.querySelector('li[data-value="a"]')!)
    await expect.poll(() => values(element)).toEqual(['b', 'c', 'a'])
    await nextFrame()
    expect(first.getAttribute('aria-label')).toBe('Tee verschieben')
  })

  test('handle="…" picks another handle; invalid JSON falls back to English', async () => {
    const { element } = render(`
      <sortable-list handle=".grip" announcements="{oops" aria-label="Custom">
        <ul>
          <li data-value="a"><span class="grip" role="button" aria-label="Drag Alpha"></span> Alpha</li>
          <li data-value="b"><span class="grip" role="button" aria-label="Drag Bravo"></span> Bravo</li>
        </ul>
      </sortable-list>
    `)
    const grip = element.querySelector<HTMLElement>('.grip')!
    await expect.poll(() => grip.getAttribute('tabindex')).toBe('0')
    await pickUp(grip)
    await expect.poll(() => dragRegion()?.textContent).toBe('Picked up Alpha. Position 1 of 2.')
    await userEvent.keyboard('{ArrowDown}')
    await userEvent.keyboard('{Enter}')
    await expect.poll(() => values(element)).toEqual(['b', 'a'])
  })

  test('keeps working after detach and reattach, and picks up a list rendered later', async () => {
    const { container, element } = render(tasks())
    await ready(element)
    element.remove()
    container.append(element)
    await pickUp(handle(element, 'docs'))
    await userEvent.keyboard('{ArrowDown}')
    await userEvent.keyboard('{Enter}')
    await expect.poll(() => values(element)).toEqual(['ship', 'docs', 'party'])

    const late = render('<sortable-list name="late" aria-label="Late"></sortable-list>').element as List
    await nextFrame()
    const list = document.createElement('ol')
    for (const value of ['x', 'y']) {
      const item = document.createElement('li')
      item.dataset.value = value
      item.textContent = value.toUpperCase()
      list.append(item)
    }
    late.append(list)
    await expect.poll(() => list.querySelector('li')?.getAttribute('tabindex')).toBe('0')
    expect(late.matches(':state(empty)')).toBe(false)
  })

  test('has no accessibility violations, at rest and while dragging', async () => {
    const { container, element } = render(tasks())
    await ready(element)
    await expectNoA11yViolations(container)
    await pickUp(handle(element, 'ship'))
    await expectNoA11yViolations(container)
    await userEvent.keyboard('{Escape}')

    // Items without handles become the buttons themselves: they live in a <div data-part="items">.
    const plain = render(`
      <sortable-list aria-label="Colors">
        <div data-part="items"><div data-value="red">Red</div><div data-value="green">Green</div><div data-value="blue">Blue</div></div>
      </sortable-list>
    `)
    const chip = plain.element.querySelector<HTMLElement>('[data-value="red"]')!
    await expect.poll(() => chip.getAttribute('tabindex')).toBe('0')
    await expect.element(chip).toHaveRole('button')
    await expect.element(chip).toHaveAccessibleName('Red')
    await expectNoA11yViolations(plain.container)
    await pickUp(chip)
    await userEvent.keyboard('{ArrowDown}')
    await userEvent.keyboard('{Enter}')
    await expect.poll(() => [...plain.element.querySelectorAll('[data-value]')].map((el) => el.getAttribute('data-value'))).toEqual(['green', 'red', 'blue'])
  })

  test('horizontal, right to left: the arrow keys follow what people see', async () => {
    const { element } = render(`
      <sortable-list dir="rtl" orientation="horizontal" aria-label="Chips">
        <div data-part="items" style="display: flex; gap: 8px; inline-size: max-content">
          <div data-value="a">Alpha</div><div data-value="b">Bravo</div><div data-value="c">Charlie</div>
        </div>
      </sortable-list>
    `)
    const chip = element.querySelector<HTMLElement>('[data-value="a"]')!
    await expect.poll(() => chip.getAttribute('tabindex')).toBe('0')
    const order = () => [...element.querySelectorAll('[data-value]:not([data-dnd-placeholder])')].map((el) => el.getAttribute('data-value'))

    await pickUp(chip)
    // Right to left, the next item sits on the left.
    await userEvent.keyboard('{ArrowRight}')
    await nextFrame()
    expect(order()).toEqual(['a', 'b', 'c'])
    await userEvent.keyboard('{ArrowLeft}')
    await expect.poll(order).toEqual(['b', 'a', 'c'])
    await userEvent.keyboard('{Enter}')
    await expect.poll(() => element.matches(':state(dragging)')).toBe(false)
    expect(order()).toEqual(['b', 'a', 'c'])
  })

  test('motion: pointer moves glide, keyboard moves and reduced motion are instant', async () => {
    const markup = (id: string) => `
      <sortable-list id="${id}" aria-label="Motion">
        <ul>
          <li data-value="a">Alpha</li>
          <li data-value="b">Bravo <button type="button" commandfor="${id}" command="--move" data-to="up">Move Bravo up (${id})</button></li>
        </ul>
      </sortable-list>`
    const moving = (list: Element) => [...list.querySelectorAll('li')].some((li) => li.getAnimations().length > 0)

    const pointer = render(markup('motion-pointer')).element
    const up = page.getByRole('button', { name: 'Move Bravo up (motion-pointer)' })
    await expect.element(up).not.toHaveAttribute('aria-disabled')
    await userEvent.click(up)
    await expect.poll(() => values(pointer)).toEqual(['b', 'a'])
    expect(moving(pointer)).toBe(true)

    const keyboard = render(markup('motion-keyboard')).element
    const button = keyboard.querySelector('button')!
    await expect.poll(() => button.hasAttribute('aria-disabled')).toBe(false)
    button.focus()
    await userEvent.keyboard('{Enter}')
    await expect.poll(() => values(keyboard)).toEqual(['b', 'a'])
    expect(moving(keyboard)).toBe(false)

    const original = window.matchMedia
    window.matchMedia = ((query: string) => {
      if (!query.includes('prefers-reduced-motion')) return original.call(window, query)
      return {
        matches: /reduce/.test(query),
        media: query,
        onchange: null,
        addEventListener() {},
        removeEventListener() {},
        addListener() {},
        removeListener() {},
        dispatchEvent: () => false,
      }
    }) as typeof window.matchMedia
    try {
      const reduced = render(markup('motion-reduced')).element
      const reducedButton = reduced.querySelector('button')!
      await expect.poll(() => reducedButton.hasAttribute('aria-disabled')).toBe(false)
      await userEvent.click(page.getByRole('button', { name: 'Move Bravo up (motion-reduced)' }))
      await expect.poll(() => values(reduced)).toEqual(['b', 'a'])
      expect(moving(reduced)).toBe(false)
    } finally {
      window.matchMedia = original
    }
  })

  test('--move with previous-list and next-list: the buttons of a card travel with it across the board', async () => {
    const card = (value: string, label: string) => `
      <li data-value="${value}">${label}
        <button type="button" commandfor="col-1" command="--move" data-to="previous-list" aria-label="Move ${label} to the previous column">←</button>
        <button type="button" commandfor="col-1" command="--move" data-to="next-list" aria-label="Move ${label} to the next column">→</button>
      </li>`
    const { container } = render(`
      <div>
        <sortable-list id="col-1" group="cards" aria-label="To do"><ul>${card('a', 'Alpha')}</ul></sortable-list>
        <sortable-list id="col-2" group="cards" aria-label="Doing"><ul>${card('b', 'Bravo')}</ul></sortable-list>
        <sortable-list id="col-3" group="cards" aria-label="Done"><ul></ul></sortable-list>
      </div>
    `)
    const [first, second, third] = [...container.querySelectorAll<List>('sortable-list')] as [List, List, List]
    const next = page.getByRole('button', { name: 'Move Alpha to the next column' })
    const previous = page.getByRole('button', { name: 'Move Alpha to the previous column' })
    await expect.element(previous).toHaveAttribute('aria-disabled', 'true')
    await expect.element(next).not.toHaveAttribute('aria-disabled')

    await userEvent.click(next)
    await expect.poll(() => values(second)).toEqual(['b', 'a'])
    await expect.poll(() => dragRegion()?.textContent).toBe('Alpha moved to position 2 of 2 in Doing.')
    await expect.element(previous).not.toHaveAttribute('aria-disabled')
    await userEvent.click(next)
    await expect.poll(() => values(third)).toEqual(['a'])
    await expect.element(next).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(page.getByRole('button', { name: 'Move Bravo to the next column' }))
    await expect.poll(() => values(third)).toEqual(['a', 'b'])
    expect(values(first)).toEqual([])
    expect(values(second)).toEqual([])
  })
})
