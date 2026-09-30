// Browser-mode tests for <dropdown-menu> (Chromium, Firefox, WebKit; native and polyfill projects).
// Tests never import the skin: behavior and accessibility must work without CSS. The geometry
// tests (anchoring, the safe area) add a few layout rules of their own, as a skin would.
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest'
import { cdp, server, userEvent } from 'vitest/browser'
import { expectNoA11yViolations } from '@ui/test/axe'
import { nextFrame, oneEvent, render } from '@ui/test/fixture'
import type { DropdownMenu } from './schema'

const FILE_MENU = `
  <button type="button" id="file-button" commandfor="file" command="toggle-popover">File</button>
  <dropdown-menu id="file" popover>
    <button type="button" aria-keyshortcuts="Meta+N">New file <kbd aria-hidden="true">⌘N</kbd></button>
    <button type="button">Open…</button>
    <button type="button" aria-disabled="true">Save</button>
    <hr>
    <button type="button" role="menuitemcheckbox" aria-checked="true" value="hidden-files">Show hidden files</button>
    <div role="group">
      <span>Sort by</span>
      <button type="button" role="menuitemradio" aria-checked="true" value="name">Name</button>
      <button type="button" role="menuitemradio" value="date">Date</button>
    </div>
    <hr>
    <button type="button" commandfor="share" command="toggle-popover">Share</button>
    <button type="button">Print</button>
  </dropdown-menu>
  <dropdown-menu id="share" popover>
    <button type="button">Email</button>
    <button type="button">Messages</button>
    <button type="button">Copy link</button>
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
/** Test-only layout, as a skin would add it: items stacked, one per line. */
function css(text: string) {
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(text)
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  sheets.push(sheet)
}
const STACKED = 'dropdown-menu > button, dropdown-menu > [role=group] > button { display: block; inline-size: 100%; text-align: start; } dropdown-menu { min-inline-size: 10rem; }'

afterEach(() => {
  document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => !sheets.includes(sheet))
  sheets.length = 0
  vi.restoreAllMocks()
})

function setup(markup = FILE_MENU) {
  const rendered = render(markup)
  const q = rendered.query
  const item = (name: string) =>
    [...rendered.container.querySelectorAll<HTMLElement>('dropdown-menu button, dropdown-menu [role^="menuitem"]')].find((node) => nameOf(node)?.startsWith(name))!
  return {
    ...rendered,
    invoker: q('#file-button'),
    file: q<DropdownMenu>('#file'),
    share: rendered.container.querySelector<DropdownMenu>('#share')!,
    item,
  }
}

/** Focuses the invoker (which mounts the behavior) and presses a key on it. */
async function keyOpen(invoker: HTMLElement, key: string) {
  invoker.focus()
  await userEvent.keyboard(key)
}

/** A mouse move over `target` at a point, dispatched (Firefox drops real input to parallel pages). */
function pointerMove(target: Element, x: number, y: number) {
  target.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, composed: true, pointerType: 'mouse', clientX: x, clientY: y }))
}

// Runs first: the element is still undefined here, so this checks the upgrade path.
describe('before definition', () => {
  test('keeps properties set before upgrade', async () => {
    const { file } = setup()
    Object.assign(file, { placement: 'block-start', offset: '12px', morph: true })

    await import('./define')

    expect(customElements.get('dropdown-menu')).toBeDefined()
    expect(file.placement).toBe('block-start')
    expect(file.offset).toBe('12px')
    expect(file.morph).toBe(true)
    await expect.element(file).toHaveAttribute('morph')
  })

  test('a keyboard open right after definition lands on the first item, without animation', async () => {
    const { invoker, file, item } = setup()
    await import('./define')
    invoker.focus()
    await userEvent.keyboard('{Enter}')
    await expect.poll(() => isOpen(file)).toBe(true)
    await expect.poll(active).toBe(item('New file'))
    expect(hasState(file, 'instant')).toBe(true)
  })
})

describe('dropdown-menu', () => {
  beforeAll(async () => {
    await import('./define')
  })

  describe('attributes and anatomy', () => {
    test('reads placement and offset, reflects morph', () => {
      const { file } = setup()
      expect(file.placement).toBe('')
      expect(file.offset).toBe('')
      expect(file.morph).toBe(false)
      file.setAttribute('placement', 'block-start span-inline-start')
      file.setAttribute('offset', '10px')
      expect(file.placement).toBe('block-start span-inline-start')
      expect(file.offset).toBe('10px')
      file.morph = true
      expect(file.hasAttribute('morph')).toBe(true)
      file.removeAttribute('morph')
      expect(file.morph).toBe(false)
    })

    test('adds popover="auto" when the attribute is missing', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { query } = render('<dropdown-menu id="bare"><button type="button">One</button></dropdown-menu>')
      expect(query('dropdown-menu').getAttribute('popover')).toBe('auto')
    })

    test('fills in item roles, aria-checked, group names and the button state', async () => {
      const { invoker, file, item } = setup()
      invoker.focus()
      await expect.poll(() => invoker.getAttribute('aria-haspopup')).toBe('menu')
      await expect.element(invoker).toHaveAttribute('aria-expanded', 'false')
      expect(item('New file').getAttribute('role')).toBe('menuitem')
      expect(item('Share').getAttribute('role')).toBe('menuitem')
      expect(item('Share').getAttribute('aria-haspopup')).toBe('menu')
      expect(item('Share').getAttribute('aria-expanded')).toBe('false')
      expect(item('Show hidden').getAttribute('role')).toBe('menuitemcheckbox')
      expect(item('Date').getAttribute('aria-checked')).toBe('false')
      const group = file.querySelector('[role="group"]')!
      const label = group.querySelector('span')!
      expect(label.id).not.toBe('')
      expect(group.getAttribute('aria-labelledby')).toBe(label.id)
      // No class or style is ever written on author nodes.
      for (const node of file.querySelectorAll('*')) {
        expect(node.getAttribute('class')).toBeNull()
        expect(node.getAttribute('style')).toBeNull()
      }
    })

    test('exposes a menu named by its button (Chromium accessibility tree)', async () => {
      const { invoker, file } = setup()
      await keyOpen(invoker, '{Enter}')
      await expect.poll(() => isOpen(file)).toBe(true)
      const tree = await accessibilityTree()
      if (!tree.length) return
      expect(tree.find((node) => node.role === 'menu')?.name).toBe('File')
      expect(tree.filter((node) => node.role === 'menuitem').map((node) => node.name)).toContain('Open…')
      expect(tree.find((node) => node.role === 'group')?.name).toBe('Sort by')
      expect(tree.find((node) => node.role === 'menuitemcheckbox')?.name).toBe('Show hidden files')
    })
  })

  describe('keyboard', () => {
    test('Enter on the button opens on the first item, without animation', async () => {
      const { invoker, file, item } = setup()
      await keyOpen(invoker, '{Enter}')
      await expect.poll(() => isOpen(file)).toBe(true)
      await expect.poll(active).toBe(item('New file'))
      expect(hasState(file, 'instant')).toBe(true)
      expect(hasState(file, 'open')).toBe(true)
      await expect.element(invoker).toHaveAttribute('aria-expanded', 'true')
    })

    test('Space on the button opens on the first item', async () => {
      const { invoker, file, item } = setup()
      await keyOpen(invoker, ' ')
      await expect.poll(() => isOpen(file)).toBe(true)
      await expect.poll(active).toBe(item('New file'))
    })

    test('ArrowDown opens on the first item, ArrowUp on the last', async () => {
      const { invoker, file, item } = setup()
      await keyOpen(invoker, '{ArrowDown}')
      await expect.poll(() => isOpen(file)).toBe(true)
      await expect.poll(active).toBe(item('New file'))
      await userEvent.keyboard('{Escape}')
      await expect.poll(() => isOpen(file)).toBe(false)
      await expect.poll(active).toBe(invoker)

      await userEvent.keyboard('{ArrowUp}')
      await expect.poll(() => isOpen(file)).toBe(true)
      await expect.poll(active).toBe(item('Print'))
    })

    test('arrows move with wrap, Home and End jump, disabled items stay focusable', async () => {
      const { invoker, file, item } = setup()
      await keyOpen(invoker, '{Enter}')
      await expect.poll(active).toBe(item('New file'))

      await userEvent.keyboard('{ArrowDown}{ArrowDown}')
      expect(active()).toBe(item('Save'))
      expect(item('Save').getAttribute('aria-disabled')).toBe('true')
      await userEvent.keyboard('{ArrowDown}')
      expect(active()).toBe(item('Show hidden'))
      await userEvent.keyboard('{End}')
      expect(active()).toBe(item('Print'))
      await userEvent.keyboard('{ArrowDown}')
      expect(active()).toBe(item('New file'))
      await userEvent.keyboard('{ArrowUp}')
      expect(active()).toBe(item('Print'))
      await userEvent.keyboard('{Home}')
      expect(active()).toBe(item('New file'))
      // One tab stop: the focused item.
      expect(item('New file').getAttribute('tabindex')).toBe('0')
      expect(item('Print').getAttribute('tabindex')).toBe('-1')
      expect(isOpen(file)).toBe(true)
    })

    test('Escape closes and returns focus to the button', async () => {
      const { invoker, file } = setup()
      await keyOpen(invoker, '{Enter}')
      await expect.poll(() => isOpen(file)).toBe(true)
      await userEvent.keyboard('{Escape}')
      await expect.poll(() => isOpen(file)).toBe(false)
      await expect.poll(active).toBe(invoker)
      await expect.element(invoker).toHaveAttribute('aria-expanded', 'false')
      expect(hasState(file, 'open')).toBe(false)
    })

    test('Tab closes the menu and moves on', async () => {
      const { invoker, file } = setup()
      await keyOpen(invoker, '{Enter}')
      await expect.poll(() => isOpen(file)).toBe(true)
      await userEvent.keyboard('{Tab}')
      await expect.poll(() => isOpen(file)).toBe(false)
      expect(file.contains(active())).toBe(false)
    })

    test('typeahead moves to the next item that starts with the typed text', async () => {
      const { invoker, item } = setup()
      await keyOpen(invoker, '{Enter}')
      await expect.poll(active).toBe(item('New file'))

      await userEvent.keyboard('p')
      expect(active()).toBe(item('Print'))
      await wait(600)
      await userEvent.keyboard('o')
      expect(active()).toBe(item('Open'))
      await wait(600)
      // A repeated letter cycles through the items that start with it, disabled ones included.
      await userEvent.keyboard('s')
      expect(active()).toBe(item('Save'))
      await userEvent.keyboard('s')
      expect(active()).toBe(item('Show hidden'))
      await wait(600)
      // Several letters form one search; shortcuts in <kbd> are not part of the label.
      await userEvent.keyboard('sha')
      expect(active()).toBe(item('Share'))
      await wait(600)
      await userEvent.keyboard('n')
      expect(active()).toBe(item('New file'))
      await userEvent.keyboard('{Escape}')
    })

    test('a pointer open focuses the menu; the first arrow picks an item', async () => {
      const { invoker, file, item } = setup()
      await userEvent.hover(invoker)
      await userEvent.click(invoker)
      await expect.poll(() => isOpen(file)).toBe(true)
      await expect.poll(active).toBe(file)
      expect(hasState(file, 'instant')).toBe(false)
      await userEvent.keyboard('{ArrowDown}')
      expect(active()).toBe(item('New file'))
      await userEvent.keyboard('{Escape}')
      await expect.poll(() => isOpen(file)).toBe(false)
      await userEvent.click(invoker)
      await expect.poll(active).toBe(file)
      await userEvent.keyboard('{ArrowUp}')
      expect(active()).toBe(item('Print'))
    })

    test('a second press on the button closes the menu, and it stays closed', async () => {
      const { invoker, file } = setup()
      await userEvent.hover(invoker)
      await userEvent.click(invoker)
      await expect.poll(() => isOpen(file)).toBe(true)
      await wait(100)
      await userEvent.click(invoker)
      await expect.poll(() => isOpen(file)).toBe(false)
      await wait(100)
      expect(isOpen(file)).toBe(false)
      await expect.element(invoker).toHaveAttribute('aria-expanded', 'false')
      // And a third press opens it again.
      await userEvent.click(invoker)
      await expect.poll(() => isOpen(file)).toBe(true)
    })

    test('Shift+Tab from the menu to its button still closes it', async () => {
      const { invoker, file, item } = setup()
      await keyOpen(invoker, '{Enter}')
      await expect.poll(active).toBe(item('New file'))
      await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
      await expect.poll(() => isOpen(file)).toBe(false)
    })

    test('when the focused item is re-rendered away, focus moves to the item in its place', async () => {
      const { invoker, file, item } = setup()
      await keyOpen(invoker, '{Enter}')
      await expect.poll(active).toBe(item('New file'))
      await userEvent.keyboard('{ArrowDown}')
      expect(active()).toBe(item('Open'))
      item('Open').remove()
      await expect.poll(active).toBe(item('Save'))
      expect(isOpen(file)).toBe(true)
      await userEvent.keyboard('{ArrowDown}')
      expect(active()).toBe(item('Show hidden'))

      // A whole re-render: every item replaced.
      const fresh = ['Alpha', 'Beta'].map((name) => {
        const button = document.createElement('button')
        button.type = 'button'
        button.textContent = name
        return button
      })
      file.replaceChildren(...fresh)
      await expect.poll(active).toBe(fresh[1])
      expect(isOpen(file)).toBe(true)
      await userEvent.keyboard('{ArrowUp}')
      expect(active()).toBe(fresh[0])
    })

    test('Enter and Space activate items that are not buttons', async () => {
      const { invoker, file, query } = setup(`
        <button type="button" id="file-button" commandfor="file" command="toggle-popover">Edit</button>
        <dropdown-menu id="file" popover>
          <div role="menuitem" data-value="cut">Cut</div>
          <div role="menuitem" data-value="copy" data-keep-open>Copy</div>
        </dropdown-menu>
      `)
      const selected: string[] = []
      file.addEventListener('select', (event) => selected.push((event as CustomEvent).detail.value))
      await keyOpen(invoker, '{Enter}')
      await expect.poll(active).toBe(query('[data-value="cut"]'))
      await userEvent.keyboard('{ArrowDown}')
      await userEvent.keyboard(' ')
      expect(selected).toEqual(['copy'])
      expect(isOpen(file)).toBe(true)
      await userEvent.keyboard('{ArrowUp}{Enter}')
      expect(selected).toEqual(['copy', 'cut'])
      await expect.poll(() => isOpen(file)).toBe(false)
    })
  })

  describe('selection', () => {
    test('select bubbles with the item and its value, then every level closes and focus returns', async () => {
      const { container, invoker, file, item } = setup()
      const events: CustomEvent[] = []
      container.addEventListener('select', (event) => events.push(event as CustomEvent))
      await keyOpen(invoker, '{Enter}')
      await expect.poll(active).toBe(item('New file'))
      await userEvent.keyboard('{ArrowDown}{Enter}')

      expect(events).toHaveLength(1)
      const [event] = events
      expect(event!.target).toBe(file)
      expect(event!.cancelable).toBe(true)
      expect(event!.composed).toBe(true)
      expect(event!.detail.item).toBe(item('Open'))
      expect(event!.detail.value).toBe('Open…')
      expect(event!.detail.checked).toBeUndefined()
      await expect.poll(() => isOpen(file)).toBe(false)
      await expect.poll(active).toBe(invoker)
    })

    test('a pointer click selects and focus returns to the button', async () => {
      const { invoker, file, item } = setup()
      const selected = oneEvent<CustomEvent>(file, 'select')
      await userEvent.hover(invoker)
      await userEvent.click(invoker)
      await expect.poll(() => isOpen(file)).toBe(true)
      await userEvent.click(item('Print'))
      expect((await selected).detail.value).toBe('Print')
      await expect.poll(() => isOpen(file)).toBe(false)
      await expect.poll(active).toBe(invoker)
    })

    test('canceling select keeps the menu open and the item unchanged', async () => {
      const { invoker, file, item } = setup()
      file.addEventListener('select', (event) => event.preventDefault())
      await keyOpen(invoker, '{Enter}')
      await expect.poll(() => isOpen(file)).toBe(true)
      item('Show hidden').focus()
      await userEvent.keyboard('{Enter}')
      expect(item('Show hidden').getAttribute('aria-checked')).toBe('true')
      await nextFrame()
      expect(isOpen(file)).toBe(true)
    })

    test('checkbox items toggle; radio items are exclusive within their group', async () => {
      const { invoker, file, item } = setup()
      const details: { value: string; checked?: boolean }[] = []
      file.addEventListener('select', (event) => details.push((event as CustomEvent).detail))

      await keyOpen(invoker, '{Enter}')
      await expect.poll(() => isOpen(file)).toBe(true)
      item('Show hidden').focus()
      await userEvent.keyboard('{Enter}')
      expect(item('Show hidden').getAttribute('aria-checked')).toBe('false')
      expect(details.at(-1)).toMatchObject({ value: 'hidden-files', checked: false })
      await expect.poll(() => isOpen(file)).toBe(false)

      await keyOpen(invoker, '{Enter}')
      await expect.poll(() => isOpen(file)).toBe(true)
      item('Date').focus()
      await userEvent.keyboard(' ')
      expect(details.at(-1)).toMatchObject({ value: 'date', checked: true })
      expect(item('Date').getAttribute('aria-checked')).toBe('true')
      expect(item('Name').getAttribute('aria-checked')).toBe('false')
      expect(item('Show hidden').getAttribute('aria-checked')).toBe('false')
    })

    test('data-keep-open keeps the menu open after a selection', async () => {
      const { invoker, file, item } = setup()
      file.querySelector('[role="group"]')!.setAttribute('data-keep-open', '')
      await keyOpen(invoker, '{Enter}')
      await expect.poll(() => isOpen(file)).toBe(true)
      item('Date').focus()
      await userEvent.keyboard('{Enter}')
      expect(item('Date').getAttribute('aria-checked')).toBe('true')
      await nextFrame()
      expect(isOpen(file)).toBe(true)
      expect(active()).toBe(item('Date'))
    })

    test('disabled items do nothing', async () => {
      const { invoker, file, item } = setup()
      const selected = vi.fn()
      file.addEventListener('select', selected)
      await keyOpen(invoker, '{Enter}')
      await expect.poll(() => isOpen(file)).toBe(true)
      item('Save').focus()
      await userEvent.keyboard('{Enter}')
      item('Save').click()
      await nextFrame()
      expect(selected).not.toHaveBeenCalled()
      expect(isOpen(file)).toBe(true)
    })
  })

  describe('submenus', () => {
    test('→ opens a submenu on its first item and keeps the parent open; ← closes it', async () => {
      const { invoker, file, share, item } = setup()
      await keyOpen(invoker, '{Enter}')
      await expect.poll(() => isOpen(file)).toBe(true)
      item('Share').focus()
      await userEvent.keyboard('{ArrowRight}')
      await expect.poll(() => isOpen(share)).toBe(true)
      expect(active()).toBe(item('Email'))
      expect(isOpen(file)).toBe(true)
      await expect.poll(() => hasState(share, 'submenu')).toBe(true)
      expect(hasState(file, 'submenu')).toBe(false)
      await expect.element(item('Share')).toHaveAttribute('aria-expanded', 'true')

      await userEvent.keyboard('{ArrowDown}')
      expect(active()).toBe(item('Messages'))
      await userEvent.keyboard('{ArrowLeft}')
      await expect.poll(() => isOpen(share)).toBe(false)
      expect(isOpen(file)).toBe(true)
      expect(active()).toBe(item('Share'))
      await expect.element(item('Share')).toHaveAttribute('aria-expanded', 'false')
    })

    test('Enter opens a submenu; Escape closes one level and returns to its item', async () => {
      const { invoker, file, share, item } = setup()
      await keyOpen(invoker, '{Enter}')
      await expect.poll(() => isOpen(file)).toBe(true)
      item('Share').focus()
      await userEvent.keyboard('{Enter}')
      await expect.poll(() => isOpen(share)).toBe(true)
      await expect.poll(active).toBe(item('Email'))

      await userEvent.keyboard('{Escape}')
      await expect.poll(() => isOpen(share)).toBe(false)
      expect(isOpen(file)).toBe(true)
      await expect.poll(active).toBe(item('Share'))
    })

    test('a selection in a submenu closes every level and returns focus to the button', async () => {
      const { invoker, file, share, item } = setup()
      const selected = oneEvent<CustomEvent>(share, 'select')
      await keyOpen(invoker, '{Enter}')
      await expect.poll(() => isOpen(file)).toBe(true)
      item('Share').focus()
      await userEvent.keyboard('{ArrowRight}')
      await expect.poll(active).toBe(item('Email'))
      await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}')
      expect((await selected).detail.value).toBe('Copy link')
      await expect.poll(() => isOpen(share)).toBe(false)
      await expect.poll(() => isOpen(file)).toBe(false)
      await expect.poll(active).toBe(invoker)
    })

    test('right-to-left: ArrowLeft opens a submenu and ArrowRight closes it', async () => {
      const { invoker, file, share, item, container } = setup()
      container.dir = 'rtl'
      await keyOpen(invoker, '{Enter}')
      await expect.poll(() => isOpen(file)).toBe(true)
      item('Share').focus()
      await userEvent.keyboard('{ArrowRight}')
      await nextFrame()
      expect(isOpen(share)).toBe(false)
      await userEvent.keyboard('{ArrowLeft}')
      await expect.poll(() => isOpen(share)).toBe(true)
      expect(active()).toBe(item('Email'))
      await userEvent.keyboard('{ArrowRight}')
      await expect.poll(() => isOpen(share)).toBe(false)
      expect(active()).toBe(item('Share'))
    })

    test('hover moves focus and opens a submenu after a moment; another item closes it', async () => {
      css(STACKED)
      const { invoker, file, share, item } = setup()
      await userEvent.hover(invoker)
      await userEvent.click(invoker)
      await expect.poll(() => isOpen(file)).toBe(true)

      await userEvent.hover(item('Open'))
      await expect.poll(active).toBe(item('Open'))
      await userEvent.hover(item('Share'))
      await expect.poll(active).toBe(item('Share'))
      await expect.poll(() => isOpen(share)).toBe(true)
      // Opened by hover, focus stays on the item until the pointer moves into the submenu.
      expect(active()).toBe(item('Share'))
      await expect.poll(() => hasState(share, 'side-right')).toBe(true)

      await userEvent.hover(item('Email'))
      await expect.poll(active).toBe(item('Email'))
      expect(isOpen(file)).toBe(true)

      await userEvent.hover(item('Open'))
      await expect.poll(active).toBe(item('Open'))
      await expect.poll(() => isOpen(share)).toBe(false)
      expect(isOpen(file)).toBe(true)
    })

    test('a click on an item whose submenu hover opened keeps it open', async () => {
      css(STACKED)
      const { invoker, file, share, item } = setup()
      await userEvent.hover(invoker)
      await userEvent.click(invoker)
      await expect.poll(() => isOpen(file)).toBe(true)
      await userEvent.hover(item('Share'))
      await expect.poll(() => isOpen(share)).toBe(true)
      await userEvent.click(item('Share'))
      await nextFrame()
      expect(isOpen(share)).toBe(true)
    })

    test('the safe area keeps a submenu open while the pointer crosses other items on its way', async () => {
      css(STACKED)
      const { invoker, file, share, item } = setup()
      await userEvent.hover(invoker)
      await userEvent.click(invoker)
      await expect.poll(() => isOpen(file)).toBe(true)
      const shareItem = item('Share')
      const print = item('Print')

      const from = { x: rect(shareItem).right - 30, y: rect(shareItem).bottom - 2 }
      pointerMove(shareItem, from.x, from.y)
      await expect.poll(() => isOpen(share)).toBe(true)
      await expect.poll(() => hasState(share, 'side-right')).toBe(true)
      expect(rect(share).left).toBeGreaterThan(rect(shareItem).right - 1)

      // Diagonally down towards the submenu, across Print: still Share's.
      pointerMove(print, from.x + 12, rect(print).top + 3)
      await wait(150)
      expect(active()).toBe(shareItem)
      expect(isOpen(share)).toBe(true)

      // Away from the submenu: Print takes over and the submenu closes.
      pointerMove(print, rect(print).left + 4, rect(print).top + 3)
      await expect.poll(active).toBe(print)
      await expect.poll(() => isOpen(share)).toBe(false)
    })

    test('resting inside the safe area hands over to the item under the pointer', async () => {
      css(STACKED)
      const { invoker, file, share, item } = setup()
      await userEvent.hover(invoker)
      await userEvent.click(invoker)
      await expect.poll(() => isOpen(file)).toBe(true)
      const shareItem = item('Share')
      const print = item('Print')
      const from = { x: rect(shareItem).right - 30, y: rect(shareItem).bottom - 2 }
      pointerMove(shareItem, from.x, from.y)
      await expect.poll(() => isOpen(share)).toBe(true)

      pointerMove(print, from.x + 12, rect(print).top + 3)
      await wait(100)
      expect(active()).toBe(shareItem)
      await expect.poll(active, { timeout: 1500 }).toBe(print)
      await expect.poll(() => isOpen(share)).toBe(false)
    })
  })

  describe('anchoring and motion', () => {
    test('anchors below its button and grows out of it', async () => {
      css(STACKED)
      const { invoker, file } = setup()
      await userEvent.hover(invoker)
      await userEvent.click(invoker)
      await expect.poll(() => isOpen(file)).toBe(true)
      if (!CSS.supports('position-area: block-end')) return
      await expect.poll(() => hasState(file, 'side-bottom')).toBe(true)
      expect(hasState(file, 'align-start')).toBe(true)
      expect(rect(file).top).toBeCloseTo(rect(invoker).bottom + 6, 0)
      expect(rect(file).left).toBeCloseTo(rect(invoker).left, 0)
      expect(getComputedStyle(file).getPropertyValue('--transform-origin').trim()).toMatch(/px top$/)
      // Implicit anchoring: nothing written on the button.
      expect(invoker.getAttribute('style')).toBeNull()
    })

    test('a keyboard open is instant, a pointer open animates', async () => {
      const { invoker, file } = setup()
      await keyOpen(invoker, '{Enter}')
      await expect.poll(() => isOpen(file)).toBe(true)
      expect(hasState(file, 'instant')).toBe(true)
      await userEvent.keyboard('{Escape}')
      await expect.poll(() => isOpen(file)).toBe(false)

      await userEvent.click(invoker)
      await expect.poll(() => isOpen(file)).toBe(true)
      expect(hasState(file, 'instant')).toBe(false)
    })

    test('morph runs a view transition for pointer opens only', async () => {
      const { invoker, file } = setup()
      file.morph = true
      if (typeof document.startViewTransition !== 'function') return
      const start = vi.spyOn(document, 'startViewTransition')
      await keyOpen(invoker, '{Enter}')
      await expect.poll(() => isOpen(file)).toBe(true)
      expect(start).not.toHaveBeenCalled()
      await userEvent.keyboard('{Escape}')
      await expect.poll(() => isOpen(file)).toBe(false)

      await userEvent.click(invoker)
      await expect.poll(() => isOpen(file)).toBe(true)
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) expect(start).toHaveBeenCalled()
    })

    test('the morph pair carries its transition class, the button only while it runs', async () => {
      const { invoker, file } = setup()
      file.morph = true
      if (typeof document.startViewTransition !== 'function' || !CSS.supports('view-transition-class: a')) return
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const classOf = (element: Element) => getComputedStyle(element).getPropertyValue('view-transition-class').trim()
      const seen: string[][] = []
      const transitions: ViewTransition[] = []
      const original = document.startViewTransition.bind(document)
      vi.spyOn(document, 'startViewTransition').mockImplementation((argument) => {
        seen.push([classOf(invoker), classOf(file)])
        const transition = original(argument as StartViewTransitionOptions)
        transitions.push(transition)
        return transition
      })
      invoker.removeAttribute('id')
      await userEvent.hover(invoker)
      await userEvent.click(invoker)
      await expect.poll(() => transitions.length).toBe(1)
      await transitions[0]!.finished
      expect(isOpen(file)).toBe(true)
      expect(seen[0]).toEqual(['dropdown-menu-morph', 'dropdown-menu-morph'])
      // Afterwards the button and the menu are as they were: no class, no id on the button.
      await expect.poll(() => classOf(invoker)).toBe('none')
      expect(classOf(file)).toBe('none')
      expect(invoker.hasAttribute('id')).toBe(false)

      await userEvent.click(invoker)
      await expect.poll(() => transitions.length).toBe(2)
      await transitions[1]!.finished
      expect(isOpen(file)).toBe(false)
      expect(seen[1]).toEqual(['dropdown-menu-morph', 'dropdown-menu-morph'])
      await expect.poll(() => classOf(invoker)).toBe('none')
      expect(invoker.hasAttribute('id')).toBe(false)
    })
  })

  describe('pointer and scrolling', () => {
    test('hovering a partly hidden item never scrolls the menu; arrow keys do', async () => {
      css(STACKED + ' #file { max-block-size: 100px; } #file > button { block-size: 24px; }')
      const { invoker, file: menu } = setup(`
        <button type="button" id="file-button" commandfor="file" command="toggle-popover">Long</button>
        <dropdown-menu id="file" popover>
          ${Array.from({ length: 12 }, (_, index) => `<button type="button">Item ${index + 1}</button>`).join('')}
        </dropdown-menu>
      `)
      await userEvent.hover(invoker)
      await userEvent.click(invoker)
      await expect.poll(() => isOpen(menu)).toBe(true)
      const items = [...menu.querySelectorAll('button')]
      const clipped = items.find((node) => rect(node).bottom > rect(menu).bottom && rect(node).top < rect(menu).bottom)!
      expect(clipped).toBeDefined()
      pointerMove(clipped, rect(clipped).left + 4, rect(clipped).top + 2)
      await expect.poll(active).toBe(clipped)
      await nextFrame()
      expect(menu.scrollTop).toBe(0)
      await userEvent.keyboard('{ArrowDown}')
      await expect.poll(() => menu.scrollTop).toBeGreaterThan(0)
    })
  })

  describe('lifecycle', () => {
    test('takes off the attributes it added to items and groups when removed', async () => {
      const { invoker, file, item } = setup()
      await keyOpen(invoker, '{Enter}')
      await expect.poll(() => isOpen(file)).toBe(true)
      const share = item('Share')
      const group = file.querySelector<HTMLElement>('[role="group"]')!
      const label = group.firstElementChild!
      expect(item('Open').getAttribute('role')).toBe('menuitem')
      expect(share.getAttribute('aria-haspopup')).toBe('menu')
      expect(group.getAttribute('aria-labelledby')).toBe(label.id)
      await userEvent.keyboard('{Escape}')
      await expect.poll(() => isOpen(file)).toBe(false)

      const [open, date, hidden] = [item('Open'), item('Date'), item('Show hidden')]
      file.remove()
      await nextFrame()
      await nextFrame()
      expect(open.hasAttribute('role')).toBe(false)
      expect(open.hasAttribute('tabindex')).toBe(false)
      expect(date.hasAttribute('aria-checked')).toBe(false)
      // Author-written attributes stay.
      expect(hidden.getAttribute('role')).toBe('menuitemcheckbox')
      expect(hidden.getAttribute('aria-checked')).toBe('true')
      expect(share.hasAttribute('aria-haspopup')).toBe(false)
      expect(share.hasAttribute('aria-expanded')).toBe(false)
      expect(group.hasAttribute('aria-labelledby')).toBe(false)
      expect(label.hasAttribute('id')).toBe(false)
    })


    test('survives a move, and takes its state off the button when removed', async () => {
      const { container, invoker, file } = setup()
      invoker.focus()
      await expect.poll(() => invoker.getAttribute('aria-haspopup')).toBe('menu')
      file.remove()
      container.append(file)
      await nextFrame()
      expect(invoker.getAttribute('aria-expanded')).toBe('false')

      file.remove()
      await nextFrame()
      expect(invoker.hasAttribute('aria-expanded')).toBe(false)
      expect(invoker.hasAttribute('aria-haspopup')).toBe(false)
      container.append(file)
      await keyOpen(invoker, '{Enter}')
      await expect.poll(() => isOpen(file)).toBe(true)
    })
  })

  describe('accessibility', () => {
    test('has no violations closed, open and with a submenu open', async () => {
      const { container, invoker, file, share, item } = setup()
      await expectNoA11yViolations(container)
      await keyOpen(invoker, '{Enter}')
      await expect.poll(() => isOpen(file)).toBe(true)
      await expectNoA11yViolations(container)
      item('Share').focus()
      await userEvent.keyboard('{ArrowRight}')
      await expect.poll(() => isOpen(share)).toBe(true)
      await expectNoA11yViolations(container)
    })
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

