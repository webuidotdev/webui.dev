// Browser-mode tests (Vitest + Playwright: Chromium, Firefox, WebKit, plus the polyfill project).
// Tests never import skins: each fixture sizes the row and its buttons with inline styles.
// Coverage (docs/contracts/element-api.md §9, docs/specs/swipe-actions.md): properties before
// upgrade, attribute <-> property, the initial position, commands, events (bubbles, cancelable,
// reason), mouse drag and touch swipes, full swipe, action clicks, groups, focus reveal, Escape,
// outside presses, taps on an open row, right to left, detach/reattach, axe.
import { afterEach, beforeAll, describe, expect, test } from 'vitest'
import { page, server, userEvent } from 'vitest/browser'
import { expectNoA11yViolations } from '@ui/test/axe'
import { fixture, oneEvent, render } from '@ui/test/fixture'
import { drag, swipe } from '@ui/test/gestures'
import type { SwipeActions } from './schema'

type Row = InstanceType<typeof SwipeActions>
interface ActionDetail {
  action: string
  reason: 'click' | 'full-swipe'
  side: 'leading' | 'trailing'
  button: HTMLElement
}

const WIDTH = 320
const BUTTON = 80
// Resting points, left to right: leading open (0), closed (80), trailing open (80 + 160 = 240),
// and with a trailing primary the full swipe (240 + 320 - 160 = 400).
const CLOSED = BUTTON
const TRAILING = BUTTON + 2 * BUTTON
const FULL = CLOSED + WIDTH

interface Options {
  id?: string
  name?: string
  attributes?: string
  primary?: boolean
  leadingPrimary?: boolean
  dir?: 'ltr' | 'rtl'
  label?: string
}

function markup({ id = 'row', name = '', attributes = '', primary = true, leadingPrimary = false, dir, label = 'Lunch on Friday?' }: Options = {}) {
  const button = `style="inline-size: ${BUTTON}px; block-size: 100%"`
  return `
    <swipe-actions id="${id}" ${name ? `name="${name}"` : ''} ${dir ? `dir="${dir}"` : ''} style="inline-size: ${WIDTH}px; block-size: 60px" ${attributes}>
      <div slot="leading" style="display: flex"><button type="button" data-action="read" ${leadingPrimary ? 'data-primary' : ''} ${button}>Mark read</button></div>
      <a href="#${id}-message" style="display: block">${label}</a>
      <div slot="trailing" style="display: flex">
        <button type="button" data-action="archive" ${button}>Archive</button>
        <button type="button" data-action="delete" ${primary ? 'data-primary' : ''} ${button}>Delete</button>
      </div>
    </swipe-actions>
  `
}

function setup(options: Options = {}) {
  const rendered = render(markup(options))
  return { ...rendered, row: rendered.element as Row }
}

/** Resolves once behavior has mounted: the element activates as it nears the viewport. */
async function mounted(row: Element) {
  await expect.poll(() => row.shadowRoot?.querySelector('slot[name="leading"]')?.hasAttribute('data-mounted'), { timeout: 4000 }).toBe(true)
}

/** Resolves once the row rests: no swipe, drag or release in flight. */
async function resting(row: Element) {
  await expect.poll(() => row.matches(':state(swiping), :state(dragging), :state(moving)'), { timeout: 4000 }).toBe(false)
}

/** Emulates `prefers-reduced-motion: reduce` for script, so every programmatic move is instant. */
function reduceMotion() {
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
  restores.push(() => (window.matchMedia = original))
}

const restores: (() => void)[] = []
afterEach(() => {
  for (const restore of restores.splice(0).toReversed()) restore()
})

const frames = (count = 2) =>
  new Promise<void>((resolve) => {
    const step = (left: number) => (left ? requestAnimationFrame(() => step(left - 1)) : resolve())
    step(count)
  })

/** A dispatched touch event: engines without touch input still run the row's listeners. */
const touch = (row: Element, type: 'touchstart' | 'touchend') => {
  const event = new Event(type, { bubbles: true })
  Object.defineProperty(event, 'touches', { value: [] })
  row.dispatchEvent(event)
}

const events = <T,>(target: EventTarget, type: string) => {
  const list: CustomEvent<T>[] = []
  target.addEventListener(type, (event) => list.push(event as CustomEvent<T>))
  return list
}

/** A mouse drag that starts near the row's trailing edge (real input stays inside the row). */
const dragRow = (row: Element, dx: number, options: { steps?: number; duration?: number; settle?: number } = {}) =>
  drag(row, { at: { x: dx < 0 ? WIDTH - 10 : 10, y: 30 }, dx, steps: 12, duration: 300, settle: 120, ...options })

// Runs first: the element is still undefined here, so this checks the upgrade path.
describe('before definition', () => {
  test('keeps properties set before upgrade', async () => {
    reduceMotion()
    const element = fixture(markup())
    Object.assign(element, { open: 'trailing', fullSwipe: false })

    await import('./define')

    const row = element as Row
    expect(customElements.get('swipe-actions')).toBeDefined()
    expect(row.open).toBe('trailing')
    expect(row.fullSwipe).toBe(false)
    await expect.element(element).toHaveAttribute('open', 'trailing')
    await expect.element(element).toHaveAttribute('full-swipe', 'false')
    await mounted(row)
    await expect.poll(() => row.scrollLeft).toBe(TRAILING)
    expect(row.matches(':state(open-trailing)')).toBe(true)
  })
})

describe('swipe-actions', () => {
  beforeAll(async () => {
    await import('./define')
  })

  describe('position', () => {
    test('the row starts on its content, with the actions out of view', async () => {
      const { row } = setup()
      await mounted(row)
      expect(row.scrollLeft).toBe(CLOSED)
      const box = row.getBoundingClientRect()
      const link = row.querySelector('a')!.getBoundingClientRect()
      expect(link.left).toBeCloseTo(box.left, 0)
      expect(link.width).toBeCloseTo(WIDTH, 0)
      expect(row.open).toBe('')
      expect(row.hasAttribute('open')).toBe(false)
      expect(row.matches(':state(open-leading), :state(open-trailing)')).toBe(false)
    })

    test('before behavior mounts, the leading actions stay out of the row', async () => {
      // A row far below the viewport stays dormant (visible activation).
      const { container, row } = setup()
      container.style.marginBlockStart = '300vh'
      const leading = row.querySelector<HTMLElement>('[slot="leading"]')!
      expect(row.scrollLeft).toBe(0)
      expect(leading.getBoundingClientRect().right).toBeLessThanOrEqual(row.getBoundingClientRect().left + 0.5)
      expect(row.querySelector('a')!.getBoundingClientRect().left).toBeCloseTo(row.getBoundingClientRect().left, 0)
    })

    test('open="trailing" at load shows the trailing actions without animating', async () => {
      const { row } = setup({ attributes: 'open="trailing"' })
      await mounted(row)
      expect(row.scrollLeft).toBe(TRAILING)
      expect(row.matches(':state(open-trailing)')).toBe(true)
    })

    test('the full-swipe room exists only for a side with a usable primary action', async () => {
      const { row } = setup({ primary: true })
      await mounted(row)
      const spacers = row.shadowRoot!.querySelectorAll<HTMLElement>('[part^="spacer"]')
      expect([...spacers].map((spacer) => spacer.hidden)).toEqual([true, false])
      expect(row.scrollWidth - row.clientWidth).toBe(FULL)

      row.fullSwipe = false
      await expect.poll(() => row.scrollWidth - row.clientWidth).toBe(TRAILING)
      expect(row.scrollLeft).toBe(CLOSED)

      row.fullSwipe = true
      row.querySelector<HTMLButtonElement>('[data-primary]')!.disabled = true
      await expect.poll(() => spacers[1]!.hidden).toBe(true)
      expect(row.scrollLeft).toBe(CLOSED)
    })
  })

  describe('properties and attributes', () => {
    test('open reflects, moves the row and fires openchange once it rests', async () => {
      reduceMotion()
      const { row, container } = setup()
      await mounted(row)
      const changes = events<{ side: string }>(container, 'openchange')

      row.open = 'trailing'
      await expect.poll(() => row.scrollLeft).toBe(TRAILING)
      await expect.element(row).toHaveAttribute('open', 'trailing')
      expect(row.matches(':state(open-trailing)')).toBe(true)

      row.setAttribute('open', 'leading')
      await expect.poll(() => row.scrollLeft).toBe(0)
      expect(row.matches(':state(open-leading)')).toBe(true)
      expect(row.matches(':state(open-trailing)')).toBe(false)

      row.removeAttribute('open')
      await expect.poll(() => row.scrollLeft).toBe(CLOSED)
      expect(row.open).toBe('')

      expect(changes.map((event) => event.detail.side)).toEqual(['trailing', 'leading', ''])
      expect(changes.every((event) => event.bubbles && !event.cancelable)).toBe(true)
    })

    test('open animates by default and reports the side once it arrives', async () => {
      const { row } = setup()
      await mounted(row)
      const change = oneEvent<CustomEvent<{ side: string }>>(row, 'openchange', { timeout: 3000 })
      row.open = 'trailing'
      expect((await change).detail.side).toBe('trailing')
      expect(row.scrollLeft).toBe(TRAILING)
    })

    test('an unusable value reads back as the side the row rests on', async () => {
      reduceMotion()
      const { row } = setup()
      await mounted(row)
      row.open = 'sideways' as Row['open']
      await expect.poll(() => row.open).toBe('')
      expect(row.scrollLeft).toBe(CLOSED)
    })

    test('name and full-swipe', async () => {
      const { row } = setup({ name: 'inbox', attributes: 'full-swipe="false"' })
      expect(row.name).toBe('inbox')
      expect(row.fullSwipe).toBe(false)
      row.fullSwipe = true
      expect(row.hasAttribute('full-swipe')).toBe(false)
      row.name = 'archive'
      await expect.element(row).toHaveAttribute('name', 'archive')
    })
  })

  describe('commands', () => {
    test('--open shows the side named by data-side, --close closes', async () => {
      reduceMotion()
      render(`
        <button type="button" commandfor="row" command="--open" data-side="leading">Show leading</button>
        <button type="button" commandfor="row" command="--open">Show actions</button>
        <button type="button" commandfor="row" command="--close">Close</button>
        ${markup()}
      `)
      const row = document.getElementById('row') as Row
      await mounted(row)

      await userEvent.click(page.getByRole('button', { name: 'Show actions' }))
      await expect.poll(() => row.scrollLeft).toBe(TRAILING)
      expect(row.open).toBe('trailing')

      await userEvent.click(page.getByRole('button', { name: 'Show leading' }))
      await expect.poll(() => row.scrollLeft).toBe(0)
      expect(row.open).toBe('leading')

      await userEvent.click(page.getByRole('button', { name: 'Close' }))
      await expect.poll(() => row.scrollLeft).toBe(CLOSED)
      expect(row.open).toBe('')
    })

    test('a show-actions button inside the row hands keyboard focus to the actions', async () => {
      render(`
        <swipe-actions id="menu-row" style="inline-size: ${WIDTH}px; block-size: 60px">
          <div style="display: flex"><a href="#m">Lunch on Friday?</a><button type="button" commandfor="menu-row" command="--open">Actions</button></div>
          <div slot="trailing" style="display: flex"><button type="button" data-action="delete" style="inline-size: ${BUTTON}px">Delete</button></div>
        </swipe-actions>
      `)
      const row = document.getElementById('menu-row') as Row
      await mounted(row)
      page.getByRole('button', { name: 'Actions' }).element().focus()
      await userEvent.keyboard('{Enter}')
      await expect.element(page.getByRole('button', { name: 'Delete' })).toHaveFocus()
      await expect.poll(() => row.open).toBe('trailing')
      // Keyboard moves don't animate.
      expect(row.scrollLeft).toBe(WIDTH + BUTTON - WIDTH)
    })
  })

  describe('swiping', () => {
    test('a mouse drag opens the trailing side', async () => {
      const { row } = setup()
      await mounted(row)
      const change = oneEvent<CustomEvent<{ side: string }>>(row, 'openchange', { timeout: 4000 })

      await dragRow(row, -150)
      await resting(row)
      expect((await change).detail.side).toBe('trailing')
      await expect.poll(() => row.scrollLeft).toBe(TRAILING)
      expect(row.open).toBe('trailing')
    })

    test('a short slow drag springs back closed', async () => {
      const { row } = setup()
      await mounted(row)
      await dragRow(row, -40, { steps: 8, duration: 240, settle: 150 })
      await resting(row)
      expect(row.scrollLeft).toBe(CLOSED)
      expect(row.open).toBe('')
    })

    test('a flick from closed stops at the actions, never a full swipe', async () => {
      const { row } = setup()
      await mounted(row)
      const actions = events<ActionDetail>(row, 'action')
      await dragRow(row, -60, { steps: 4, duration: 40, settle: 0 })
      await resting(row)
      await expect.poll(() => row.scrollLeft).toBe(TRAILING)
      expect(actions).toHaveLength(0)
    })

    test('a drag toward the end opens the leading side', async () => {
      const { row } = setup()
      await mounted(row)
      await dragRow(row, 70)
      await resting(row)
      await expect.poll(() => row.scrollLeft).toBe(0)
      expect(row.open).toBe('leading')
    })

    test('a touch swipe opens the trailing side (touch on Chromium)', async () => {
      const { row } = setup()
      await mounted(row)
      await swipe(row, { at: { x: WIDTH - 10, y: 30 }, dx: -150, steps: 12, duration: 240, settle: 120 })
      await expect.poll(() => row.open, { timeout: 4000 }).toBe('trailing')
      await resting(row)
      expect(row.scrollLeft).toBe(TRAILING)
    })

    test('the click that ends a drag does not follow the link', async () => {
      const { row } = setup()
      await mounted(row)
      let clicks = 0
      row.querySelector('a')!.addEventListener('click', (event) => {
        clicks++
        event.preventDefault()
      })
      await dragRow(row, -150)
      await resting(row)
      expect(clicks).toBe(0)
    })
  })

  describe('interruptions', () => {
    test('a finger on a gliding row holds it where it is; lifting settles it without a jump', async () => {
      const { row } = setup()
      await mounted(row)
      row.open = 'trailing'
      await expect.poll(() => row.scrollLeft > CLOSED + 10, { timeout: 2000 }).toBe(true)
      const caught = row.scrollLeft
      touch(row, 'touchstart')
      await frames(3)
      expect(row.scrollLeft).toBe(caught)
      expect(row.matches(':state(moving)')).toBe(true)

      touch(row, 'touchend')
      const positions: number[] = []
      const sample = () => {
        positions.push(row.scrollLeft)
        if (row.matches(':state(moving)')) requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample)
      await resting(row)
      expect([CLOSED, TRAILING]).toContain(row.scrollLeft)
      // A glide from where it was caught: no frame moves it more than a spring step.
      const trail = [caught, ...positions]
      const steps = trail.slice(1).map((value, i) => Math.abs(value - trail[i]!))
      expect(Math.max(...steps)).toBeLessThan(40)
    })

    test('a sideways wheel on a gliding row holds it, then it settles once the wheel stops', async () => {
      const { row } = setup()
      await mounted(row)
      row.open = 'trailing'
      await expect.poll(() => row.scrollLeft > CLOSED + 10, { timeout: 2000 }).toBe(true)
      const caught = row.scrollLeft
      row.dispatchEvent(new WheelEvent('wheel', { deltaX: 4, bubbles: true }))
      await frames(3)
      expect(row.scrollLeft).toBe(caught)
      await resting(row)
      expect([CLOSED, TRAILING]).toContain(row.scrollLeft)
    })
  })

  describe('full swipe', () => {
    test('swiping past the actions runs the primary action, then the row closes', async () => {
      const { row, container } = setup()
      await mounted(row)
      const actions = events<ActionDetail>(container, 'action')

      // Released past halfway through the room (armed): about 290px of travel from closed.
      await dragRow(row, -300, { settle: 0 })
      await expect.poll(() => actions.length, { timeout: 4000 }).toBe(1)
      const [event] = actions
      expect(event!.detail.action).toBe('delete')
      expect(event!.detail.reason).toBe('full-swipe')
      expect(event!.detail.side).toBe('trailing')
      expect(event!.detail.button).toBe(row.querySelector('[data-primary]'))
      expect(event!.bubbles && event!.cancelable).toBe(true)

      await expect.poll(() => row.scrollLeft, { timeout: 4000 }).toBe(CLOSED)
      await resting(row)
      expect(row.open).toBe('')
      expect(row.matches(':state(armed)')).toBe(false)
    })

    test('a slow drag past halfway arms the full swipe; preventDefault keeps the row there', async () => {
      const { row } = setup()
      await mounted(row)
      row.addEventListener('action', (event) => event.preventDefault())
      const action = oneEvent<CustomEvent<ActionDetail>>(row, 'action', { timeout: 4000 })

      // The drag starts moving the row once it locks (one step in): it travels about 270px.
      await dragRow(row, -290, { settle: 200 })
      expect((await action).detail.reason).toBe('full-swipe')
      await resting(row)
      expect(row.scrollLeft).toBe(FULL)
      expect(row.matches(':state(armed)')).toBe(true)
      expect(row.open).toBe('trailing')

      // Nothing runs twice while it is held there; closing brings the content back.
      row.open = ''
      await expect.poll(() => row.scrollLeft, { timeout: 3000 }).toBe(CLOSED)
      await resting(row)
      expect(row.matches(':state(armed)')).toBe(false)
    })

    test('a moving release short of armed stops at the actions, however fast', async () => {
      const { row } = setup()
      await mounted(row)
      const actions = events<ActionDetail>(row, 'action')
      // Released moving, just past the actions (about 190px of travel, armed from 240).
      await dragRow(row, -200, { settle: 0 })
      expect(row.matches(':state(armed)')).toBe(false)
      await resting(row)
      await expect.poll(() => row.scrollLeft).toBe(TRAILING)
      expect(row.open).toBe('trailing')
      await new Promise((resolve) => setTimeout(resolve, 200))
      expect(actions).toHaveLength(0)
    })

    test('a touch fling short of armed stops at the actions (touch on Chromium)', async () => {
      const { row } = setup()
      await mounted(row)
      const actions = events<ActionDetail>(row, 'action')
      await swipe(row, { at: { x: WIDTH - 10, y: 30 }, dx: -200, steps: 8, duration: 120, settle: 0 })
      await expect.poll(() => row.open, { timeout: 4000 }).toBe('trailing')
      await resting(row)
      expect(row.scrollLeft).toBe(TRAILING)
      expect(actions).toHaveLength(0)
    })

    test('actions as wide as the row never run a full swipe when their side opens', async () => {
      const wide = `style="inline-size: 110px"`
      render(`
        <swipe-actions id="wide" style="inline-size: ${WIDTH}px; block-size: 60px">
          <div slot="leading" style="display: flex">
            <button type="button" data-action="read" data-primary ${wide}>Read</button>
            <button type="button" data-action="pin" ${wide}>Pin</button>
            <button type="button" data-action="mute" ${wide}>Mute</button>
          </div>
          <a href="#wide-message" style="display: block">Lunch on Friday?</a>
        </swipe-actions>
      `)
      const row = document.getElementById('wide') as Row
      await mounted(row)
      // No room beside the actions: no full-swipe room either.
      expect(row.shadowRoot!.querySelector<HTMLElement>('[part="spacer-leading"]')!.hidden).toBe(true)
      const actions = events<ActionDetail>(row, 'action')
      await dragRow(row, 200)
      await resting(row)
      await expect.poll(() => row.open).toBe('leading')
      expect(row.scrollLeft).toBe(0)
      expect(actions).toHaveLength(0)

      // Room again once the row is wide enough.
      row.style.inlineSize = `${3 * 110 + 160}px`
      await expect.poll(() => row.shadowRoot!.querySelector<HTMLElement>('[part="spacer-leading"]')!.hidden).toBe(false)
      expect(row.open).toBe('leading')
    })

    test('full-swipe="false" stops at the actions', async () => {
      const { row } = setup({ attributes: 'full-swipe="false"' })
      await mounted(row)
      const actions = events<ActionDetail>(row, 'action')
      await dragRow(row, -300, { settle: 0 })
      await resting(row)
      await expect.poll(() => row.scrollLeft).toBe(TRAILING)
      expect(actions).toHaveLength(0)
    })

    test('the leading side runs its own primary action', async () => {
      const { row } = setup({ leadingPrimary: true })
      await mounted(row)
      // The leading room comes first: closed is further along now.
      await expect.poll(() => row.scrollLeft).toBe(WIDTH)
      const action = oneEvent<CustomEvent<ActionDetail>>(row, 'action', { timeout: 4000 })
      await dragRow(row, 300, { settle: 0 })
      const { detail } = await action
      expect(detail.action).toBe('read')
      expect(detail.side).toBe('leading')
      await expect.poll(() => row.scrollLeft, { timeout: 4000 }).toBe(WIDTH)
    })
  })

  describe('actions', () => {
    test('clicking an action fires action and closes the row', async () => {
      reduceMotion()
      const { row, container } = setup({ attributes: 'open="trailing"' })
      await mounted(row)
      const actions = events<ActionDetail>(container, 'action')

      await userEvent.click(page.getByRole('button', { name: 'Archive' }))
      expect(actions).toHaveLength(1)
      expect(actions[0]!.detail).toMatchObject({ action: 'archive', reason: 'click', side: 'trailing' })
      await expect.poll(() => row.scrollLeft).toBe(CLOSED)
      expect(row.open).toBe('')
    })

    test('a canceled action keeps the row open; a canceled click runs nothing', async () => {
      reduceMotion()
      const { row } = setup({ attributes: 'open="trailing"' })
      await mounted(row)
      const actions = events<ActionDetail>(row, 'action')
      row.addEventListener('action', (event) => event.preventDefault(), { once: true })

      await userEvent.click(page.getByRole('button', { name: 'Delete' }))
      expect(actions).toHaveLength(1)
      expect(row.open).toBe('trailing')
      expect(row.scrollLeft).toBe(TRAILING)

      const archive = row.querySelector<HTMLButtonElement>('[data-action="archive"]')!
      archive.addEventListener('click', (event) => event.preventDefault(), { once: true })
      await userEvent.click(archive)
      expect(actions).toHaveLength(1)
    })

    test('disabled actions do nothing', async () => {
      reduceMotion()
      const { row } = setup({ attributes: 'open="trailing"' })
      await mounted(row)
      const archive = row.querySelector<HTMLButtonElement>('[data-action="archive"]')!
      archive.setAttribute('aria-disabled', 'true')
      const actions = events<ActionDetail>(row, 'action')
      // aria-disabled buttons still receive clicks (Playwright refuses to click them).
      archive.click()
      expect(actions).toHaveLength(0)
      expect(row.open).toBe('trailing')
    })

    test('a tap on the content of an open row closes it without following the link', async () => {
      reduceMotion()
      const { row, container } = setup({ attributes: 'open="trailing"' })
      await mounted(row)
      let reached = 0
      container.addEventListener('click', () => reached++)
      const hash = location.hash
      // The visible part of the link, left of the actions.
      await userEvent.click(page.getByRole('link'), { position: { x: 20, y: 20 } })
      await expect.poll(() => row.scrollLeft).toBe(CLOSED)
      expect(location.hash).toBe(hash)
      expect(reached).toBe(0)
    })
  })

  describe('groups and dismissal', () => {
    test('rows that share a name keep one open, like <details name>', async () => {
      reduceMotion()
      const { query } = render(`
        ${markup({ id: 'first', name: 'inbox' })}
        ${markup({ id: 'second', name: 'inbox', label: 'Invoice 2041' })}
        ${markup({ id: 'other', name: 'drafts', label: 'Draft' })}
      `)
      const first = query<Row>('#first')
      const second = query<Row>('#second')
      const other = query<Row>('#other')
      await mounted(first)
      await mounted(second)
      await mounted(other)

      first.open = 'trailing'
      other.open = 'trailing'
      await expect.poll(() => first.scrollLeft).toBe(TRAILING)

      second.open = 'leading'
      await expect.poll(() => second.scrollLeft).toBe(0)
      await expect.poll(() => first.open).toBe('')
      await expect.poll(() => first.scrollLeft).toBe(CLOSED)
      // Another name is another group.
      expect(other.open).toBe('trailing')
    })

    test('swiping another row of the group closes the open one', async () => {
      const { query } = render(`
        ${markup({ id: 'first', name: 'inbox' })}
        ${markup({ id: 'second', name: 'inbox', label: 'Invoice 2041' })}
      `)
      const first = query<Row>('#first')
      const second = query<Row>('#second')
      await mounted(first)
      await mounted(second)
      first.open = 'trailing'
      await expect.poll(() => first.open).toBe('trailing')
      await resting(first)

      await dragRow(second, -150)
      await expect.poll(() => second.open, { timeout: 4000 }).toBe('trailing')
      await expect.poll(() => first.open).toBe('')
    })

    test('a resize keeps the open row of a group open', async () => {
      reduceMotion()
      const { container, query } = render(`
        ${markup({ id: 'first', name: 'inbox' })}
        ${markup({ id: 'second', name: 'inbox', label: 'Invoice 2041' })}
      `)
      const first = query<Row>('#first')
      const second = query<Row>('#second')
      await mounted(first)
      await mounted(second)
      first.open = 'trailing'
      await expect.poll(() => first.scrollLeft).toBe(TRAILING)

      // Both rows re-snap to their resting points: neither is a person swiping.
      for (const row of [first, second]) row.style.inlineSize = `${WIDTH + 40}px`
      await new Promise((resolve) => setTimeout(resolve, 400))
      expect(first.open).toBe('trailing')
      expect(second.open).toBe('')
      expect(first.scrollLeft).toBe(TRAILING)
      expect(container.contains(first)).toBe(true)
    })

    test('scrolling the list closes a row that was swiped open, not one opened on purpose', async () => {
      const { container } = render(`
        <div class="scroller" style="block-size: 150px; overflow-y: auto">
          ${markup({ id: 'swiped' })}
          ${markup({ id: 'kept' })}
          <div style="block-size: 600px"></div>
        </div>
      `)
      const scroller = container.querySelector<HTMLElement>('.scroller')!
      const swiped = container.querySelector<Row>('#swiped')!
      const kept = container.querySelector<Row>('#kept')!
      await mounted(swiped)
      await mounted(kept)
      await dragRow(swiped, -150)
      await expect.poll(() => swiped.open, { timeout: 4000 }).toBe('trailing')
      await resting(swiped)
      // Opened by script (a press on the other row would close this one as an outside press).
      kept.open = 'trailing'
      await expect.poll(() => kept.scrollLeft, { timeout: 3000 }).toBe(TRAILING)
      await resting(kept)
      // Opening a row of no group leaves the swiped one open.
      expect(swiped.open).toBe('trailing')

      scroller.scrollTop = 40
      await expect.poll(() => swiped.open, { timeout: 3000 }).toBe('')
      expect(kept.open).toBe('trailing')
    })

    test('a press outside closes the open row', async () => {
      reduceMotion()
      render(`<button type="button">Elsewhere</button>${markup()}`)
      const row = document.getElementById('row') as Row
      await mounted(row)
      row.open = 'trailing'
      await expect.poll(() => row.scrollLeft).toBe(TRAILING)

      await userEvent.click(page.getByRole('button', { name: 'Elsewhere' }))
      await expect.poll(() => row.open).toBe('')
      expect(row.scrollLeft).toBe(CLOSED)
    })
  })

  describe('keyboard', () => {
    // Tab order differs between engines on macOS (WebKit and Firefox skip buttons or links by
    // default), so focus moves by script after a key press, which keeps focus keyboard-visible.
    async function tabTo(target: HTMLElement | SVGElement) {
      await userEvent.keyboard('{Shift}')
      // What a Tab press would say (the modality tracker ignores a lone modifier, like Shift+click).
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
      target.focus()
      await expect.element(target).toHaveFocus()
    }

    test('focus on an action reveals its side, and focus on the content closes the row', async () => {
      render(`<button type="button">Before</button>${markup()}<button type="button">After</button>`)
      const row = document.getElementById('row') as Row
      await mounted(row)

      await tabTo(page.getByRole('button', { name: 'Mark read' }).element())
      await expect.poll(() => row.open).toBe('leading')
      expect(row.scrollLeft).toBe(0)

      await tabTo(page.getByRole('link').element())
      await expect.poll(() => row.open).toBe('')
      expect(row.scrollLeft).toBe(CLOSED)

      await tabTo(page.getByRole('button', { name: 'Delete' }).element())
      await expect.poll(() => row.open).toBe('trailing')
      expect(row.scrollLeft).toBe(TRAILING)
      // The focused action is fully in view.
      const box = row.getBoundingClientRect()
      const button = page.getByRole('button', { name: 'Delete' }).element().getBoundingClientRect()
      expect(button.right).toBeLessThanOrEqual(box.right + 0.5)

      // Leaving the row with the keyboard closes it behind you.
      await tabTo(page.getByRole('button', { name: 'After' }).element())
      await expect.poll(() => row.open).toBe('')
    })

    test('Tab moves through the actions in order and reveals each side', async ({ skip }) => {
      // WebKit and Firefox on macOS skip buttons on Tab by default: real Tab runs in Chromium.
      if (server.browser !== 'chromium') skip('Tab skips buttons in this engine on macOS')
      render(`<button type="button">Before</button>${markup()}`)
      const row = document.getElementById('row') as Row
      await mounted(row)
      page.getByRole('button', { name: 'Before' }).element().focus()

      await userEvent.keyboard('{Tab}')
      await expect.element(page.getByRole('button', { name: 'Mark read' })).toHaveFocus()
      await expect.poll(() => row.open).toBe('leading')
      expect(row.scrollLeft).toBe(0)

      await userEvent.keyboard('{Tab}')
      await expect.element(page.getByRole('link')).toHaveFocus()
      await expect.poll(() => row.open).toBe('')

      await userEvent.keyboard('{Tab}')
      await expect.element(page.getByRole('button', { name: 'Archive' })).toHaveFocus()
      await expect.poll(() => row.open).toBe('trailing')
      expect(row.scrollLeft).toBe(TRAILING)
    })

    test('focus that reached an action before the row mounted is shown once it mounts', async () => {
      const { container } = render(`
        ${markup({ id: 'far-trailing' })}
        ${markup({ id: 'far-leading', label: 'Invoice 2041' })}
      `)
      // Far below the viewport, the rows are dormant (visible activation).
      container.style.marginBlockStart = '400vh'
      const trailing = document.getElementById('far-trailing') as Row
      const leading = document.getElementById('far-leading') as Row
      const remove = trailing.querySelector<HTMLElement>('[data-action="delete"]')!
      await tabTo(remove)
      await mounted(trailing)
      await expect.poll(() => trailing.open).toBe('trailing')
      const box = trailing.getBoundingClientRect()
      const rect = remove.getBoundingClientRect()
      expect(rect.left).toBeGreaterThanOrEqual(box.left - 0.5)
      expect(rect.right).toBeLessThanOrEqual(box.right + 0.5)

      const read = leading.querySelector<HTMLElement>('[data-action="read"]')!
      await tabTo(read)
      await mounted(leading)
      await expect.poll(() => leading.open).toBe('leading')
      expect(read.getBoundingClientRect().left).toBeGreaterThanOrEqual(leading.getBoundingClientRect().left - 0.5)
    })

    test('a row with nothing focusable takes focus itself when the keyboard closes it', async () => {
      render(`
        <swipe-actions id="card" style="inline-size: ${WIDTH}px; block-size: 60px">
          <div style="display: block">Deploy finished</div>
          <div slot="trailing" style="display: flex">
            <button type="button" data-action="snooze" style="inline-size: ${BUTTON}px">Snooze</button>
            <button type="button" data-action="clear" style="inline-size: ${BUTTON}px">Clear</button>
          </div>
        </swipe-actions>
      `)
      const row = document.getElementById('card') as Row
      await mounted(row)
      const card = row.querySelector<HTMLElement>(':scope > :not([slot])')!

      await tabTo(page.getByRole('button', { name: 'Clear' }).element())
      await expect.poll(() => row.open).toBe('trailing')
      await userEvent.keyboard('{Escape}')
      await expect.poll(() => row.open).toBe('')
      expect(document.activeElement).toBe(card)
      expect(card.getAttribute('tabindex')).toBe('-1')

      await tabTo(page.getByRole('button', { name: 'Snooze' }).element())
      await expect.poll(() => row.open).toBe('trailing')
      await userEvent.keyboard('{Enter}')
      await expect.poll(() => row.open).toBe('')
      expect(document.activeElement).toBe(card)
    })

    test('Escape closes the row and moves focus to the content', async () => {
      render(`<button type="button">Before</button>${markup()}`)
      const row = document.getElementById('row') as Row
      await mounted(row)
      await tabTo(page.getByRole('button', { name: 'Archive' }).element())
      await expect.poll(() => row.open).toBe('trailing')

      await userEvent.keyboard('{Escape}')
      await expect.poll(() => row.open).toBe('')
      expect(row.scrollLeft).toBe(CLOSED)
      await expect.element(page.getByRole('link')).toHaveFocus()
    })

    test('Enter on an action runs it, closes the row at once and keeps focus in view', async () => {
      const { row } = setup()
      await mounted(row)
      const actions = events<ActionDetail>(row, 'action')
      await tabTo(page.getByRole('button', { name: 'Archive' }).element())
      await expect.poll(() => row.open).toBe('trailing')

      await userEvent.keyboard('{Enter}')
      expect(actions[0]?.detail).toMatchObject({ action: 'archive', reason: 'click' })
      await expect.poll(() => row.open).toBe('')
      expect(row.scrollLeft).toBe(CLOSED)
      await expect.element(page.getByRole('link')).toHaveFocus()
    })

    test('focus from a pointer press does not move the row', async () => {
      reduceMotion()
      const { row } = setup({ attributes: 'open="trailing"' })
      await mounted(row)
      const actions = events<ActionDetail>(row, 'action')
      row.addEventListener('action', (event) => event.preventDefault())
      await userEvent.click(page.getByRole('button', { name: 'Archive' }))
      expect(actions).toHaveLength(1)
      expect(row.open).toBe('trailing')
      expect(row.scrollLeft).toBe(TRAILING)
    })
  })

  describe('right to left', () => {
    test('rests on the content and opens each side the mirrored way', async () => {
      const { row } = setup({ dir: 'rtl' })
      await mounted(row)
      expect(row.scrollLeft).toBe(-CLOSED)
      const box = row.getBoundingClientRect()
      expect(row.querySelector('a')!.getBoundingClientRect().right).toBeCloseTo(box.right, 0)

      // The trailing actions sit on the left: the content moves right to reveal them.
      await dragRow(row, 150)
      await resting(row)
      await expect.poll(() => row.open).toBe('trailing')
      expect(row.scrollLeft).toBe(-TRAILING)
      const archive = row.querySelector('[data-action="archive"]')!.getBoundingClientRect()
      expect(archive.left).toBeGreaterThanOrEqual(box.left - 0.5)
      expect(archive.right).toBeLessThanOrEqual(box.right + 0.5)
    })

    test('a full swipe works right to left', async () => {
      const { row } = setup({ dir: 'rtl' })
      await mounted(row)
      const action = oneEvent<CustomEvent<ActionDetail>>(row, 'action', { timeout: 4000 })
      await dragRow(row, 300, { settle: 0 })
      expect((await action).detail).toMatchObject({ action: 'delete', reason: 'full-swipe', side: 'trailing' })
    })
  })

  describe('lifecycle', () => {
    test('keeps its side across detach and reattach', async () => {
      reduceMotion()
      const { container, row } = setup({ attributes: 'open="trailing"' })
      await mounted(row)

      row.remove()
      container.append(row)

      await expect.poll(() => row.scrollLeft).toBe(TRAILING)
      expect(row.open).toBe('trailing')
      expect(row.matches(':state(open-trailing)')).toBe(true)
    })

    test('comes back on its content after a move in another task', async () => {
      const { container, row } = setup()
      await mounted(row)
      row.remove()
      await new Promise((resolve) => setTimeout(resolve, 20))
      container.append(row)
      await mounted(row)
      await expect.poll(() => row.scrollLeft).toBe(CLOSED)
    })

    test('rows of a group stay closed after a hidden ancestor shows them again', async () => {
      const { container, query } = render(`
        ${markup({ id: 'first', name: 'inbox', leadingPrimary: true })}
        ${markup({ id: 'second', name: 'inbox', leadingPrimary: true, label: 'Invoice 2041' })}
      `)
      const first = query<Row>('#first')
      const second = query<Row>('#second')
      await mounted(first)
      await mounted(second)
      // With a full swipe on both sides the content rests one row width further in.
      const closed = first.scrollLeft
      const changes = events(container, 'openchange')
      const actions = events<ActionDetail>(container, 'action')

      // A view that slides away, a tab panel, a filtered list: the rows lose their layout.
      container.style.display = 'none'
      await new Promise((resolve) => setTimeout(resolve, 100))
      expect(first.clientWidth).toBe(0)
      container.style.display = ''
      // Layout read before the row has measured itself again, as a view transition would.
      expect(first.clientWidth).toBe(WIDTH)
      await new Promise((resolve) => setTimeout(resolve, 1000))

      for (const row of [first, second]) {
        expect(row.open).toBe('')
        expect(row.scrollLeft).toBe(closed)
      }
      expect(changes).toHaveLength(0)
      expect(actions).toHaveLength(0)

      // The full swipe still has its room.
      await dragRow(first, -300, { settle: 0 })
      await expect.poll(() => actions.length, { timeout: 4000 }).toBe(1)
      expect(actions[0]!.detail.reason).toBe('full-swipe')
    })
  })

  test('has no accessibility violations, closed and open', async () => {
    reduceMotion()
    const { container, query } = render(`<ul aria-label="Inbox"><li>${markup()}</li></ul>`)
    const row = query<Row>('swipe-actions')
    await mounted(row)
    await expectNoA11yViolations(container)
    row.open = 'trailing'
    await expect.poll(() => row.scrollLeft).toBe(TRAILING)
    await expectNoA11yViolations(container)
    await expect.element(page.getByRole('button', { name: 'Delete' })).toBeInTheDocument()
    await expect.element(page.getByRole('link', { name: 'Lunch on Friday?' })).toBeInTheDocument()
  })
})
