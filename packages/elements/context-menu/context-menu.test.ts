// Browser-mode tests for <context-menu> (Chromium, Firefox, WebKit; native and polyfill projects).
// Tests never import the skin: behavior and accessibility must work without CSS. Geometry tests
// add a few layout rules of their own, as a skin would. Right-clicks, keys and long presses are
// dispatched where a test doesn't need trusted input (Firefox drops real input to parallel pages);
// a real right-click, real keys and a real touch long-press (Chromium) cover the trusted paths.
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest'
import { cdp, server, userEvent } from 'vitest/browser'
import { expectNoA11yViolations } from '@ui/test/axe'
import { longPress } from '@ui/test/gestures'
import { nextFrame, oneEvent, render } from '@ui/test/fixture'
import type { ContextMenu } from './schema'

const FILES = `
  <ul id="files" aria-label="Files">
    <li tabindex="0" id="report">report.pdf</li>
    <li tabindex="0" id="budget">budget.xlsx</li>
    <li tabindex="0" id="notes">notes.md</li>
  </ul>
  <context-menu for="files" popover>
    <div data-part="preview"></div>
    <button type="button" value="open">Open</button>
    <button type="button" value="rename">Rename</button>
    <button type="button" aria-disabled="true" value="share">Share</button>
    <hr>
    <button type="button" role="menuitemcheckbox" aria-checked="false" value="star">Star</button>
    <div role="group">
      <span>Color</span>
      <button type="button" role="menuitemradio" aria-checked="true" value="none">None</button>
      <button type="button" role="menuitemradio" value="red">Red</button>
    </div>
    <hr>
    <button type="button" commandfor="move" command="toggle-popover">Move to</button>
    <button type="button" value="delete">Delete</button>
  </context-menu>
  <dropdown-menu id="move" popover>
    <button type="button" value="archive">Archive</button>
    <button type="button" value="projects">Projects</button>
  </dropdown-menu>
  <button type="button" id="after">After</button>
`

const isOpen = (element: Element) => element.matches(':popover-open')
const hasState = (element: Element, name: string) => element.matches(`:state(${name})`)
const rect = (element: Element) => element.getBoundingClientRect()
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const active = () => document.activeElement
const nameOf = (element: Element | null) => element?.textContent?.replace(/\s+/g, ' ').trim()

const sheets: CSSStyleSheet[] = []
/** Test-only layout, as a skin would add it. */
function css(text: string) {
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(text)
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  sheets.push(sheet)
}
const LAYOUT = `
  context-menu > button, context-menu > [role=group] > button { display: block; inline-size: 100%; block-size: 28px; text-align: start; }
  context-menu { inline-size: 12rem; }
  #files { margin: 40px; padding: 0; list-style: none; inline-size: 300px; }
  #files li { block-size: 40px; }
`

afterEach(async () => {
  for (const menu of document.querySelectorAll<HTMLElement>('context-menu, dropdown-menu')) {
    if (menu.matches(':popover-open')) menu.hidePopover()
  }
  document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => !sheets.includes(sheet))
  sheets.length = 0
  vi.restoreAllMocks()
  document.documentElement.removeAttribute('dir')
})

function setup(markup = FILES) {
  css(LAYOUT)
  const rendered = render(markup)
  const menu = rendered.container.querySelector<ContextMenu>('context-menu')!
  const item = (name: string) =>
    [...menu.querySelectorAll<HTMLElement>('button, [role^="menuitem"]')].find((node) => nameOf(node)?.startsWith(name))!
  return { ...rendered, menu, item, row: (id: string) => rendered.query(`#${id}`) }
}

/**
 * A right-click at a viewport point, dispatched: pointerdown, then contextmenu. By default the
 * button is up by the time `contextmenu` fires (Windows); `buttons: 2` keeps it down (macOS, Linux).
 */
function rightClick(target: Element, x?: number, y?: number, buttons = 0, modifiers: { shiftKey?: boolean } = {}) {
  const box = rect(target)
  const clientX = x ?? box.left + box.width / 2
  const clientY = y ?? box.top + box.height / 2
  target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, pointerType: 'mouse', button: 2, buttons: 2, clientX, clientY, ...modifiers }))
  const event = new PointerEvent('contextmenu', { bubbles: true, composed: true, cancelable: true, pointerType: 'mouse', button: 2, buttons, clientX, clientY, ...modifiers })
  target.dispatchEvent(event)
  return event
}

/** A touch press, dispatched. Returns the release. */
function touchDown(target: Element, pointerId = 7, x?: number, y?: number) {
  const box = rect(target)
  const clientX = x ?? box.left + box.width / 2
  const clientY = y ?? box.top + box.height / 2
  target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, pointerType: 'touch', isPrimary: true, pointerId, button: 0, buttons: 1, clientX, clientY }))
  return {
    move(dx: number, dy: number, on: Element = target) {
      on.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, composed: true, pointerType: 'touch', isPrimary: true, pointerId, buttons: 1, clientX: clientX + dx, clientY: clientY + dy }))
    },
    moveTo(x2: number, y2: number, on: Element = target) {
      on.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, composed: true, pointerType: 'touch', isPrimary: true, pointerId, buttons: 1, clientX: x2, clientY: y2 }))
    },
    up(x2 = clientX, y2 = clientY, on: Element = target) {
      on.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, composed: true, pointerType: 'touch', isPrimary: true, pointerId, button: 0, buttons: 0, clientX: x2, clientY: y2 }))
    },
  }
}

// Runs first: the element is still undefined here, so this checks the upgrade path.
describe('before definition', () => {
  test('keeps properties set before upgrade', async () => {
    const { menu } = setup()
    Object.assign(menu, { htmlFor: 'elsewhere' })
    await import('./define')
    await import('../dropdown-menu/define')
    expect(customElements.get('context-menu')).toBeDefined()
    expect(menu.htmlFor).toBe('elsewhere')
    // The property reflects, as label.htmlFor does, so the region follows it.
    await expect.poll(() => menu.getAttribute('for')).toBe('elsewhere')
  })

  // The first open on the page mounts the behavior while the menu is already open (its chunk is
  // still loading): the press, drag and release must be followed from that first open too.
  test('the first long press on the page can slide onto an item and lift to pick it', async () => {
    const { menu, row, item } = setup()
    const notes = row('notes')
    const press = touchDown(notes, 21)
    await expect.poll(() => hasState(menu, 'open'), { timeout: 3000 }).toBe(true)
    await nextFrame()
    await nextFrame()
    const rename = item('Rename')
    const target = rect(rename)
    const x = target.left + 20
    const y = target.top + 10
    press.moveTo(x, y)
    await expect.poll(active).toBe(rename)
    const selected = oneEvent<CustomEvent>(menu, 'select')
    press.up(x, y)
    const event = await selected
    expect(event.detail.value).toBe('rename')
    expect(event.detail.target).toBe(notes)
  })

  // The first submenu on the page mounts its behavior while it opens: keys pressed back to back
  // must not close the tree.
  test('the first submenu opens from keys pressed back to back', async () => {
    const { menu, row, query } = setup()
    const move = query('#move')
    row('report').focus()
    await userEvent.keyboard('{Shift>}{F10}{/Shift}')
    await expect.poll(() => isOpen(menu)).toBe(true)
    await userEvent.keyboard('{End}{ArrowUp}{ArrowRight}')
    await expect.poll(() => nameOf(active())).toBe('Archive')
    await wait(300)
    expect(isOpen(move)).toBe(true)
    expect(isOpen(menu)).toBe(true)
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => isOpen(move)).toBe(false)
    expect(isOpen(menu)).toBe(true)
  })

  test('a right-click right after definition opens at the pointer', async () => {
    const { menu, row } = setup()
    await import('./define')
    const report = row('report')
    const box = rect(report)
    const event = rightClick(report, box.left + 20, box.top + 10)
    expect(event.defaultPrevented).toBe(true)
    await expect.poll(() => isOpen(menu)).toBe(true)
    await expect.poll(() => hasState(menu, 'open')).toBe(true)
    await expect.poll(() => Math.round(rect(menu).left)).toBe(Math.round(box.left + 20))
    expect(Math.round(rect(menu).top)).toBe(Math.round(box.top + 10))
  })
})

describe('context-menu', () => {
  beforeAll(async () => {
    await import('./define')
    await import('../dropdown-menu/define')
  })

  describe('attributes and anatomy', () => {
    test('for reflects to htmlFor and back', () => {
      const { menu } = setup()
      expect(menu.htmlFor).toBe('files')
      menu.setAttribute('for', 'other')
      expect(menu.htmlFor).toBe('other')
      menu.htmlFor = 'files'
      expect(menu.htmlFor).toBe('files')
      expect(menu.target).toBe(null)
    })

    test('setting htmlFor moves the menu to another region', async () => {
      const { menu, row, container } = setup()
      const other = document.createElement('div')
      other.id = 'other-region'
      other.style.setProperty('block-size', '60px')
      container.append(other)
      menu.htmlFor = 'other-region'
      expect(menu.getAttribute('for')).toBe('other-region')
      expect(rightClick(row('report')).defaultPrevented).toBe(false)
      expect(isOpen(menu)).toBe(false)
      expect(rightClick(other).defaultPrevented).toBe(true)
      await expect.poll(() => isOpen(menu)).toBe(true)
    })

    test('adds popover="auto" when the attribute is missing', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { query } = render('<div id="area"></div><context-menu for="area"><button type="button">One</button></context-menu>')
      expect(query('context-menu').getAttribute('popover')).toBe('auto')
    })

    test('fills in roles and hides the preview part from view and from assistive technology', async () => {
      const { menu, item, row } = setup()
      rightClick(row('report'))
      await expect.poll(() => hasState(menu, 'open')).toBe(true)
      expect(menu.getAttribute('role')).toBe('menu')
      await expect.element(item('Open')).toHaveRole('menuitem')
      expect(item('Star').getAttribute('aria-checked')).toBe('false')
      expect(item('Move to').getAttribute('aria-haspopup')).toBe('menu')
      const group = menu.querySelector('[role=group]')!
      expect(group.getAttribute('aria-labelledby')).toBe(group.firstElementChild!.id)
      const preview = menu.querySelector<HTMLElement>('[data-part=preview]')!
      expect(preview.getAttribute('aria-hidden')).toBe('true')
      expect(preview.hidden).toBe(true)
    })

    test('without for, the parent element is the region', async () => {
      css(LAYOUT)
      const { query } = render(`
        <section id="card" style="block-size: 120px">
          Card
          <context-menu popover><button type="button">Copy</button></context-menu>
        </section>`)
      const menu = query<ContextMenu>('context-menu')
      rightClick(query('#card'))
      await expect.poll(() => isOpen(menu)).toBe(true)
    })
  })

  describe('right-click', () => {
    test('opens at the pointer and cancels the native menu', async () => {
      const { menu, row } = setup()
      const report = row('report')
      const box = rect(report)
      const event = rightClick(report, box.left + 30, box.top + 12)
      expect(event.defaultPrevented).toBe(true)
      await expect.poll(() => isOpen(menu)).toBe(true)
      await nextFrame()
      await nextFrame()
      expect(Math.round(rect(menu).left)).toBe(Math.round(box.left + 30))
      expect(Math.round(rect(menu).top)).toBe(Math.round(box.top + 12))
      expect(hasState(menu, 'pointer')).toBe(true)
      await expect.poll(() => hasState(menu, 'side-bottom')).toBe(true)
      expect(hasState(menu, 'align-start')).toBe(true)
      expect(menu.target).toBe(report)
      // A pointer open focuses the menu itself: no item lights up until the pointer or a key picks one.
      await expect.poll(active).toBe(menu)
    })

    test('flips above and before the pointer near the bottom-right corner', async () => {
      const { menu, row } = setup()
      const x = document.documentElement.clientWidth - 10
      const y = document.documentElement.clientHeight - 10
      rightClick(row('notes'), x, y)
      await expect.poll(() => isOpen(menu)).toBe(true)
      await expect.poll(() => Math.round(rect(menu).bottom)).toBe(Math.round(y))
      expect(Math.round(rect(menu).right)).toBe(Math.round(x))
      await expect.poll(() => hasState(menu, 'side-top')).toBe(true)
      expect(hasState(menu, 'align-end')).toBe(true)
    })

    test('opens to the left of the pointer in right-to-left pages', async () => {
      document.documentElement.dir = 'rtl'
      const { menu, row } = setup()
      const box = rect(row('budget'))
      const x = box.left + 250
      rightClick(row('budget'), x, box.top + 5)
      await expect.poll(() => isOpen(menu)).toBe(true)
      await expect.poll(() => Math.round(rect(menu).right)).toBe(Math.round(x))
      await expect.poll(() => hasState(menu, 'align-start')).toBe(true)
    })

    test('a real right-click opens it', { retry: 2 }, async () => {
      const { menu, row } = setup()
      await userEvent.click(row('budget'), { button: 'right' })
      await expect.poll(() => isOpen(menu)).toBe(true)
      expect(menu.target).toBe(row('budget'))
    })

    // On macOS a Ctrl+click opens the menu on the press of the left button: its release, outside
    // the menu once it has flipped above and before the point, must not dismiss it.
    test('a Ctrl+click near the bottom-right corner stays open', { retry: 2 }, async () => {
      const { menu, row, container } = setup()
      const corner = document.createElement('div')
      for (const [name, value] of Object.entries({ position: 'fixed', right: '0', bottom: '0', 'inline-size': '80px', 'block-size': '80px' })) {
        corner.style.setProperty(name, value)
      }
      row('notes').append(corner)
      let opened = false
      menu.addEventListener('toggle', () => (opened = true), { once: true })
      await userEvent.click(corner, { position: { x: 70, y: 70 }, modifiers: ['Control'] })
      // Only macOS fires contextmenu for a Ctrl+click, and Playwright's Firefox never does.
      if (!opened) return
      await nextFrame()
      await nextFrame()
      expect(isOpen(menu)).toBe(true)
      expect(container.contains(menu)).toBe(true)
    })

    test('a second right-click moves the open menu', async () => {
      const { menu, row } = setup()
      rightClick(row('report'), 60, 50)
      await expect.poll(() => isOpen(menu)).toBe(true)
      rightClick(row('notes'), 120, 130)
      await expect.poll(() => Math.round(rect(menu).left)).toBe(120)
      expect(Math.round(rect(menu).top)).toBe(130)
      expect(menu.target).toBe(row('notes'))
    })

    test('a right-click inside the menu cancels the native menu and opens nothing else', async () => {
      const { menu, row, item } = setup()
      rightClick(row('report'))
      await expect.poll(() => isOpen(menu)).toBe(true)
      const event = rightClick(item('Open'))
      expect(event.defaultPrevented).toBe(true)
      expect(menu.target).toBe(row('report'))
    })

    test('an author handler that cancels the event keeps the menu closed', async () => {
      const { menu, row } = setup()
      row('report').addEventListener('contextmenu', (event) => event.preventDefault())
      rightClick(row('report'))
      await wait(50)
      expect(isOpen(menu)).toBe(false)
    })

    test('Shift with a right-click leaves the browser its own menu', async () => {
      const { menu, row } = setup()
      const event = rightClick(row('report'), undefined, undefined, 0, { shiftKey: true })
      expect(event.defaultPrevented).toBe(false)
      await wait(50)
      expect(isOpen(menu)).toBe(false)
    })

    test('a text field inside the region keeps the native menu, by pointer and by key', async () => {
      const { menu, query } = setup(FILES.replace('>notes.md</li>', '><input aria-label="Rename notes" value="notes.md"></li>'))
      const field = query<HTMLInputElement>('#notes input')
      expect(rightClick(field).defaultPrevented).toBe(false)
      field.focus()
      const key = new KeyboardEvent('keydown', { key: 'ContextMenu', bubbles: true, composed: true, cancelable: true })
      field.dispatchEvent(key)
      expect(key.defaultPrevented).toBe(false)
      await wait(50)
      expect(isOpen(menu)).toBe(false)
    })

    test('the innermost region wins', async () => {
      css(LAYOUT)
      const { query } = render(`
        <div id="outer" style="padding: 20px">
          <p id="inner">Inner</p>
        </div>
        <context-menu id="outer-menu" for="outer" popover><button type="button">Outer</button></context-menu>
        <context-menu id="inner-menu" for="inner" popover><button type="button">Inner</button></context-menu>`)
      rightClick(query('#inner'))
      await expect.poll(() => isOpen(query('#inner-menu'))).toBe(true)
      expect(isOpen(query('#outer-menu'))).toBe(false)
    })

    test('a region rendered after the menu works, and so does a replaced one', async () => {
      css(LAYOUT)
      const { container, query } = render('<context-menu for="late" popover><button type="button">Copy</button></context-menu>')
      const menu = query<ContextMenu>('context-menu')
      const late = document.createElement('p')
      late.id = 'late'
      late.textContent = 'Late'
      container.append(late)
      rightClick(late)
      await expect.poll(() => isOpen(menu)).toBe(true)
      menu.hidePopover()
      const replacement = late.cloneNode(true) as HTMLElement
      late.replaceWith(replacement)
      rightClick(replacement)
      await expect.poll(() => isOpen(menu)).toBe(true)
    })

    test('scrolling the page closes a menu opened at the pointer', async () => {
      const { menu, row, container } = setup()
      const spacer = document.createElement('div')
      spacer.style.setProperty('block-size', '3000px')
      container.append(spacer)
      rightClick(row('report'))
      await expect.poll(() => isOpen(menu)).toBe(true)
      await nextFrame()
      await nextFrame()
      window.scrollBy(0, 40)
      await expect.poll(() => isOpen(menu)).toBe(false)
      window.scrollTo(0, 0)
    })

    test('a held right button that slides onto an item and lets go picks it', async () => {
      const { menu, row, item } = setup()
      const report = row('report')
      const box = rect(report)
      rightClick(report, box.left + 10, box.top + 10, 2)
      await expect.poll(() => hasState(menu, 'open')).toBe(true)
      await nextFrame()
      const rename = item('Rename')
      const target = rect(rename)
      const selected = oneEvent<CustomEvent>(menu, 'select')
      rename.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, composed: true, pointerType: 'mouse', button: 2, clientX: target.left + 10, clientY: target.top + 8 }))
      const event = await selected
      expect(event.detail.value).toBe('rename')
      expect(event.detail.target).toBe(report)
    })
  })

  describe('keyboard', () => {
    test('Shift+F10 opens anchored to the focused item, on its first item, without animation', async () => {
      const { menu, row, item } = setup()
      const budget = row('budget')
      budget.focus()
      await userEvent.keyboard('{Shift>}{F10}{/Shift}')
      await expect.poll(() => isOpen(menu)).toBe(true)
      await expect.poll(active).toBe(item('Open'))
      expect(hasState(menu, 'instant')).toBe(true)
      expect(hasState(menu, 'pointer')).toBe(false)
      expect(menu.target).toBe(budget)
      if (CSS.supports('anchor-name: --a')) {
        // 4px below the item, not flush against it.
        await expect.poll(() => Math.round(rect(menu).top - rect(budget).bottom)).toBe(4)
        expect(Math.round(rect(menu).left)).toBe(Math.round(rect(budget).left))
        await expect.poll(() => hasState(menu, 'side-bottom')).toBe(true)
      }
    })

    test('the Menu key opens it too, and Escape closes it and returns focus', async () => {
      const { menu, row } = setup()
      const notes = row('notes')
      notes.focus()
      await userEvent.keyboard('{ContextMenu}')
      await expect.poll(() => isOpen(menu)).toBe(true)
      await userEvent.keyboard('{Escape}')
      await expect.poll(() => isOpen(menu)).toBe(false)
      await expect.poll(active).toBe(notes)
      await expect.poll(() => menu.target).toBe(null)
    })

    test('arrows move with wrap, Home and End jump, typing a label jumps, disabled items are reachable', async () => {
      const { menu, row, item } = setup()
      row('report').focus()
      await userEvent.keyboard('{Shift>}{F10}{/Shift}')
      await expect.poll(active).toBe(item('Open'))
      await userEvent.keyboard('{ArrowDown}')
      expect(active()).toBe(item('Rename'))
      await userEvent.keyboard('{ArrowDown}')
      expect(active()).toBe(item('Share'))
      await userEvent.keyboard('{End}')
      expect(active()).toBe(item('Delete'))
      await userEvent.keyboard('{ArrowDown}')
      expect(active()).toBe(item('Open'))
      await userEvent.keyboard('{ArrowUp}')
      expect(active()).toBe(item('Delete'))
      await userEvent.keyboard('{Home}')
      expect(active()).toBe(item('Open'))
      await userEvent.keyboard('st')
      expect(active()).toBe(item('Star'))
      expect(isOpen(menu)).toBe(true)
    })

    test('ArrowDown on the menu itself picks the first item after a pointer open', async () => {
      const { menu, row, item } = setup()
      rightClick(row('report'))
      await expect.poll(active).toBe(menu)
      await userEvent.keyboard('{ArrowDown}')
      expect(active()).toBe(item('Open'))
    })

    test('the pointer highlights the item it moves over, not one it merely rests on', async () => {
      const { menu, row, item } = setup()
      rightClick(row('report'))
      await expect.poll(active).toBe(menu)
      await nextFrame()
      const rename = item('Rename')
      const box = rect(rename)
      const move = (x: number) =>
        rename.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, composed: true, pointerType: 'mouse', clientX: x, clientY: box.top + 10 }))
      move(box.left + 10)
      expect(active()).toBe(menu)
      move(box.left + 12)
      expect(active()).toBe(rename)
      menu.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }))
      expect(active()).toBe(menu)
    })

    test('Tab after a right-click closes the menu instead of moving onto an item', async () => {
      const { menu, row } = setup()
      row('report').focus()
      rightClick(row('report'))
      await expect.poll(active).toBe(menu)
      await userEvent.keyboard('{Tab}')
      await expect.poll(() => isOpen(menu)).toBe(false)
      expect(menu.contains(active())).toBe(false)
    })

    test('Tab closes the menu', async () => {
      const { menu, row } = setup()
      row('report').focus()
      await userEvent.keyboard('{Shift>}{F10}{/Shift}')
      await expect.poll(() => isOpen(menu)).toBe(true)
      await userEvent.keyboard('{Tab}')
      await expect.poll(() => isOpen(menu)).toBe(false)
    })
  })

  describe('select', () => {
    test('carries the item, its value and the target, then closes', async () => {
      const { menu, row, item } = setup()
      rightClick(row('budget'))
      await expect.poll(() => hasState(menu, 'open')).toBe(true)
      const selected = oneEvent<CustomEvent>(menu, 'select')
      item('Rename').click()
      const event = await selected
      expect(event.bubbles).toBe(true)
      expect(event.cancelable).toBe(true)
      expect(event.detail.item).toBe(item('Rename'))
      expect(event.detail.value).toBe('rename')
      expect(event.detail.target).toBe(row('budget'))
      await expect.poll(() => isOpen(menu)).toBe(false)
      await expect.poll(() => menu.target).toBe(null)
    })

    test('canceling keeps the menu open; disabled items do nothing', async () => {
      const { menu, row, item } = setup()
      rightClick(row('budget'))
      await expect.poll(() => hasState(menu, 'open')).toBe(true)
      const listener = vi.fn((event: Event) => event.preventDefault())
      menu.addEventListener('select', listener)
      item('Open').click()
      expect(listener).toHaveBeenCalledTimes(1)
      item('Share').click()
      expect(listener).toHaveBeenCalledTimes(1)
      await wait(30)
      expect(isOpen(menu)).toBe(true)
    })

    test('checkbox and radio items update aria-checked and report it', async () => {
      const { menu, row, item } = setup()
      rightClick(row('report'))
      await expect.poll(() => hasState(menu, 'open')).toBe(true)
      const star = oneEvent<CustomEvent>(menu, 'select')
      item('Star').click()
      expect((await star).detail.checked).toBe(true)
      expect(item('Star').getAttribute('aria-checked')).toBe('true')
      rightClick(row('report'))
      await expect.poll(() => isOpen(menu)).toBe(true)
      item('Red').click()
      expect(item('Red').getAttribute('aria-checked')).toBe('true')
      expect(item('None').getAttribute('aria-checked')).toBe('false')
    })

    test('a dropdown menu opened from an item is a submenu: → opens it, ← returns, a choice closes both', async () => {
      const { menu, row, item, query } = setup()
      const move = query('#move')
      row('notes').focus()
      await userEvent.keyboard('{Shift>}{F10}{/Shift}')
      await expect.poll(active).toBe(item('Open'))
      item('Move to').focus()
      await userEvent.keyboard('{ArrowRight}')
      await expect.poll(() => isOpen(move)).toBe(true)
      expect(isOpen(menu)).toBe(true)
      await expect.poll(() => nameOf(active())).toBe('Archive')
      await userEvent.keyboard('{ArrowLeft}')
      await expect.poll(() => isOpen(move)).toBe(false)
      expect(active()).toBe(item('Move to'))
      await userEvent.keyboard('{ArrowRight}')
      await expect.poll(() => nameOf(active())).toBe('Archive')
      const target = await new Promise<Element | null>((resolve) => {
        move.addEventListener('select', () => resolve(menu.target), { once: true })
        ;(active() as HTMLElement).click()
      })
      expect(target).toBe(row('notes'))
      await expect.poll(() => isOpen(menu)).toBe(false)
      expect(isOpen(move)).toBe(false)
    })
  })

  describe('long press', () => {
    test('a touch long-press opens with a lifted preview of the pressed item', async () => {
      const { menu, row } = setup()
      const report = row('report')
      const press = touchDown(report)
      await wait(300)
      expect(isOpen(menu)).toBe(false)
      await expect.poll(() => isOpen(menu), { timeout: 1500 }).toBe(true)
      await expect.poll(() => hasState(menu, 'preview')).toBe(true)
      const preview = menu.querySelector<HTMLElement>('[data-part=preview]')!
      expect(preview.hidden).toBe(false)
      const copy = preview.firstElementChild!
      expect(copy.localName).toBe('li')
      expect(copy.textContent).toBe('report.pdf')
      expect(copy.hasAttribute('id')).toBe(false)
      expect(copy.hasAttribute('inert')).toBe(true)
      expect(menu.target).toBe(report)
      await nextFrame()
      const box = rect(report)
      const shown = rect(preview)
      expect(Math.round(shown.width)).toBe(Math.round(box.width))
      expect(Math.round(shown.height)).toBe(Math.round(box.height))
      expect(Math.abs(shown.left + shown.width / 2 - (box.left + box.width / 2))).toBeLessThan(1)
      // The menu sits under the preview, lined up with its leading edge.
      await expect.poll(() => rect(menu).top >= box.bottom).toBe(true)
      expect(Math.round(rect(menu).left)).toBe(Math.round(box.left))
      expect(hasState(menu, 'side-bottom')).toBe(true)
      // The click of the release goes nowhere.
      const clicked = vi.fn()
      report.addEventListener('click', clicked)
      press.up()
      report.click()
      expect(clicked).not.toHaveBeenCalled()
      menu.hidePopover()
      await expect.poll(() => preview.childElementCount).toBe(0)
      expect(preview.hidden).toBe(true)
    })

    test('a tall item: the preview moves and shrinks so the menu fits beside it', async () => {
      css(LAYOUT)
      const { query } = render(`
        <div id="feed" style="margin: 0; padding: 60px 40px"><figure id="photo" style="margin: 0; block-size: 560px; inline-size: 320px; background: gray">Photo</figure></div>
        <context-menu for="feed" popover>
          <div data-part="preview"></div>
          <button type="button">Copy</button><button type="button">Share</button><button type="button">Save</button>
          <button type="button">Hide</button><button type="button">Report</button><button type="button">Delete</button>
        </context-menu>`)
      const menu = query<ContextMenu>('context-menu')
      const photo = query('#photo')
      photo.setAttribute('data-context-item', '')
      touchDown(photo, 12)
      await expect.poll(() => hasState(menu, 'preview'), { timeout: 1500 }).toBe(true)
      const preview = query('[data-part=preview]')
      const height = document.documentElement.clientHeight
      await expect.poll(() => Math.round(rect(preview).height) < 560).toBe(true)
      await nextFrame()
      const shown = rect(preview)
      const surface = rect(menu)
      expect(shown.top).toBeGreaterThanOrEqual(0)
      expect(surface.bottom).toBeLessThanOrEqual(height + 1)
      // Side by side, not on top of each other.
      expect(surface.top >= shown.bottom - 1 || surface.bottom <= shown.top + 1).toBe(true)
      expect(menu.target).toBe(photo)
    })

    test('the menu hangs from the side the preview leans to', async () => {
      css(LAYOUT)
      const { query } = render(`
        <div id="chat" style="display: flex; flex-direction: column; align-items: flex-end; padding: 80px 24px">
          <p id="sent" data-context-item style="margin: 0; inline-size: 240px; block-size: 48px">See you at nine.</p>
        </div>
        <context-menu for="chat" popover><div data-part="preview"></div><button type="button">Reply</button><button type="button">Copy</button></context-menu>`)
      const menu = query<ContextMenu>('context-menu')
      const sent = query('#sent')
      touchDown(sent, 13)
      await expect.poll(() => hasState(menu, 'preview'), { timeout: 1500 }).toBe(true)
      await expect.poll(() => Math.round(rect(menu).right)).toBe(Math.round(rect(sent).right))
      expect(hasState(menu, 'align-end')).toBe(true)
    })

    test('moving the finger before the delay cancels it; a quick tap does nothing', async () => {
      const { menu, row } = setup()
      const press = touchDown(row('budget'))
      await wait(100)
      press.move(0, 20)
      await wait(600)
      expect(isOpen(menu)).toBe(false)
      const tap = touchDown(row('budget'), 8)
      tap.up()
      await wait(600)
      expect(isOpen(menu)).toBe(false)
    })

    test('without a preview part it opens next to the pressed item', async () => {
      css(LAYOUT)
      const { query } = render(`
        <ul id="plain" style="margin: 40px; list-style: none"><li id="plain-one" style="block-size: 40px">One</li></ul>
        <context-menu for="plain" popover><button type="button">Copy</button></context-menu>`)
      const menu = query<ContextMenu>('context-menu')
      touchDown(query('#plain-one'))
      await expect.poll(() => isOpen(menu), { timeout: 1500 }).toBe(true)
      expect(hasState(menu, 'preview')).toBe(false)
      expect(hasState(menu, 'pointer')).toBe(false)
      if (CSS.supports('anchor-name: --a')) {
        await expect.poll(() => rect(menu).top >= rect(query('#plain-one')).bottom).toBe(true)
      }
    })

    test('sliding the finger onto an item and lifting picks it', async () => {
      const { menu, row, item } = setup()
      const notes = row('notes')
      const press = touchDown(notes, 9)
      await expect.poll(() => hasState(menu, 'open'), { timeout: 1500 }).toBe(true)
      await nextFrame()
      await nextFrame()
      const rename = item('Rename')
      const target = rect(rename)
      const x = target.left + 20
      const y = target.top + 10
      press.moveTo(x, y)
      await expect.poll(active).toBe(rename)
      const selected = oneEvent<CustomEvent>(menu, 'select')
      press.up(x, y)
      const event = await selected
      expect(event.detail.value).toBe('rename')
      expect(event.detail.target).toBe(notes)
    })

    test('a real touch long-press opens it', { retry: 2 }, async () => {
      const { menu, row } = setup()
      const input = await longPress(row('budget'), { pointer: 'touch', duration: 700 })
      if (input !== 'touch') return // Firefox and WebKit have no touch input in Playwright.
      await expect.poll(() => isOpen(menu)).toBe(true)
      expect(hasState(menu, 'preview')).toBe(true)
      expect(menu.target).toBe(row('budget'))
    })
  })

  describe('regions', () => {
    test('a region that marks items acts only on them: other list items are not targets', async () => {
      const { query } = render(`
        <ol id="thread"><li id="day">Today</li><li id="message" data-context-item tabindex="0">Hello</li></ol>
        <context-menu for="thread" popover><button type="button">Reply</button></context-menu>`)
      const menu = query<ContextMenu>('context-menu')
      rightClick(query('#day'))
      await expect.poll(() => isOpen(menu)).toBe(true)
      expect(menu.target).toBe(null)
      menu.hidePopover()
      rightClick(query('#message'))
      await expect.poll(() => menu.target).toBe(query('#message'))
    })

    test('a press never writes on the region: the menu shows :state(pressing) instead', async () => {
      const { query } = render(`
        <section style="block-size: 80px"><p id="note">Note</p><context-menu popover><button type="button">Copy</button></context-menu></section>`)
      const menu = query<ContextMenu>('context-menu')
      const region = query('section')
      const press = touchDown(query('#note'), 31)
      expect(region.hasAttribute('id')).toBe(false)
      expect(hasState(menu, 'pressing')).toBe(true)
      const selection = () => getComputedStyle(region).getPropertyValue('user-select') || getComputedStyle(region).getPropertyValue('-webkit-user-select')
      expect(selection()).toBe('none')
      press.up()
      expect(hasState(menu, 'pressing')).toBe(false)
      expect(selection()).not.toBe('none')
      expect(region.hasAttribute('id')).toBe(false)
    })

    test('a region inside a modal dialog with the menu outside it keeps the native menu', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { query } = render(`
        <dialog id="modal"><ul id="dialog-list"><li id="dialog-row" tabindex="0">Row</li></ul></dialog>
        <context-menu for="dialog-list" popover><button type="button">Copy</button></context-menu>`)
      const menu = query<ContextMenu>('context-menu')
      const dialog = query<HTMLDialogElement>('#modal')
      dialog.showModal()
      expect(rightClick(query('#dialog-row')).defaultPrevented).toBe(false)
      await wait(50)
      expect(isOpen(menu)).toBe(false)
      dialog.close()
    })

    test('inside the modal dialog with its region, it opens and takes focus', async () => {
      const { query } = render(`
        <dialog id="modal2"><ul id="dialog-list2"><li id="dialog-row2" tabindex="0">Row</li></ul>
          <context-menu for="dialog-list2" popover><button type="button">Copy</button></context-menu></dialog>`)
      const menu = query<ContextMenu>('context-menu')
      const dialog = query<HTMLDialogElement>('#modal2')
      dialog.showModal()
      query('#dialog-row2').focus()
      await userEvent.keyboard('{Shift>}{F10}{/Shift}')
      await expect.poll(() => isOpen(menu)).toBe(true)
      await expect.poll(() => nameOf(active())).toBe('Copy')
      await userEvent.keyboard('{Escape}')
      await expect.poll(() => isOpen(menu)).toBe(false)
      expect(dialog.open).toBe(true)
      dialog.close()
    })
  })

  describe('lifecycle', () => {
    test('removing an open menu clears its target and puts focus back', async () => {
      const { menu, row, container } = setup()
      const report = row('report')
      report.focus()
      await userEvent.keyboard('{Shift>}{F10}{/Shift}')
      await expect.poll(() => isOpen(menu)).toBe(true)
      expect(menu.target).toBe(report)
      menu.remove()
      await wait(10)
      expect(menu.target).toBe(null)
      expect(active()).toBe(report)
      container.append(menu)
      await wait(10)
      expect(menu.target).toBe(null)
    })

    test('keeps working after the menu is moved, and stops once it is removed', async () => {
      const { menu, row, container } = setup()
      const holder = document.createElement('div')
      container.append(holder)
      holder.append(menu)
      rightClick(row('report'))
      await expect.poll(() => isOpen(menu)).toBe(true)
      menu.hidePopover()
      menu.remove()
      await wait(10)
      const event = rightClick(row('report'))
      expect(event.defaultPrevented).toBe(false)
      holder.append(menu)
      await wait(10)
      rightClick(row('report'))
      await expect.poll(() => isOpen(menu)).toBe(true)
    })

    test('unmounting takes back what the element wrote', async () => {
      const { menu, row, item } = setup()
      rightClick(row('report'))
      await expect.poll(() => hasState(menu, 'open')).toBe(true)
      menu.hidePopover()
      menu.remove()
      await wait(10)
      expect(menu.hasAttribute('role')).toBe(false)
      expect(item('Open').hasAttribute('role')).toBe(false)
      expect(menu.querySelector('[data-part=preview]')!.hasAttribute('aria-hidden')).toBe(false)
    })
  })

  describe('accessibility', () => {
    test('axe passes closed, open at the pointer, and open with the preview', async () => {
      const { container, menu, row } = setup()
      await expectNoA11yViolations(container)
      rightClick(row('report'))
      await expect.poll(() => hasState(menu, 'open')).toBe(true)
      await expectNoA11yViolations(container)
      menu.hidePopover()
      await expect.poll(() => hasState(menu, 'open')).toBe(false)
      touchDown(row('budget'), 11)
      await expect.poll(() => hasState(menu, 'preview'), { timeout: 1500 }).toBe(true)
      await expectNoA11yViolations(container)
    })

    test('the menu is named after its target (Chromium accessibility tree)', async () => {
      const { menu, row } = setup()
      rightClick(row('report'))
      await expect.poll(() => hasState(menu, 'open')).toBe(true)
      const tree = await accessibilityTree()
      if (!tree.length) return
      expect(tree.find((node) => node.role === 'menu')?.name).toBe('report.pdf')
      expect(tree.filter((node) => node.role === 'menuitem').map((node) => node.name)).toContain('Rename')
      expect(tree.find((node) => node.role === 'group')?.name).toBe('Color')
      // The preview is a picture of the item, not part of the menu.
      expect(tree.filter((node) => node.role === 'listitem').length).toBe(3)
    })
  })

  test('without CSS it still opens and closes, and no exit state is left behind', async () => {
    const { menu, row } = setup()
    rightClick(row('report'))
    await expect.poll(() => isOpen(menu)).toBe(true)
    menu.hidePopover()
    await expect.poll(() => hasState(menu, 'ending')).toBe(false)
  })
})

interface AXNode {
  role: string
  name: string
}

/** Chromium's accessibility tree of the test frame, through CDP. */
async function accessibilityTree(): Promise<AXNode[]> {
  if (server.browser !== 'chromium') return []
  // explicit: the provider's CDP method types aren't referenced by the test tsconfig
  const session = cdp() as unknown as { send(method: string, params?: object): Promise<unknown> }
  type Frame = { frame: { id: string }; childFrames?: Frame[] }
  const { frameTree } = (await session.send('Page.getFrameTree')) as { frameTree: Frame }
  const frames: Frame['frame'][] = []
  const visit = (node: Frame) => {
    frames.push(node.frame)
    node.childFrames?.forEach(visit)
  }
  visit(frameTree)
  const nodes: AXNode[] = []
  type RawNode = { role?: { value?: string }; name?: { value?: string }; ignored?: boolean }
  for (const frame of frames) {
    const result = (await session.send('Accessibility.getFullAXTree', { frameId: frame.id })) as { nodes: RawNode[] }
    for (const node of result.nodes) if (!node.ignored) nodes.push({ role: node.role?.value ?? '', name: node.name?.value ?? '' })
  }
  return nodes
}
