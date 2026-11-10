import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { defineComponent } from 'vue'
import { shallowRef } from '../../../src/reactivity'
import { defineElement, useElement } from '../../../src/index'
import { inPolygon, menus, openers, openMenu, rootOf, safeArea, useMenu, type MenuOptions } from '../../../src/controllers/menu'
import { lastPointer } from '../../../src/controllers/modality'
import { cleanup, frame, h } from './harness'

afterEach(cleanup)

let count = 0

/** A menu element: a popover host with `useMenu` and a plain open state. */
function define(options: Partial<MenuOptions> = {}) {
  const El = defineElement({
    tag: `menu-host-${++count}`,
    role: 'menu',
    roleAttribute: true,
    states: ['ending'],
    events: { select: { cancelable: true } },
    component: defineComponent({
      setup() {
        const context = useElement()
        const isOpen = shallowRef(context.host.matches(':popover-open'))
        context.on('toggle', () => (isOpen.value = context.host.matches(':popover-open')))
        context.on('beforetoggle', (event) => (isOpen.value = (event as ToggleEvent).newState === 'open'))
        useMenu(context, { isOpen, ...options })
        return () => null
      },
    }),
  })
  El.define()
  return El
}

function render(options: Partial<MenuOptions> = {}) {
  const El = define(options)
  const menu = new El()
  menu.id = `menu-${count}`
  menu.popover = 'auto'
  menus.add(menu)
  const items = ['Open', 'Rename', 'Delete'].map((label) => h('button', { type: 'button' }, label))
  items[2]!.setAttribute('aria-disabled', 'true')
  menu.append(...items)
  const invoker = h('button', { commandfor: menu.id, command: 'toggle-popover' }, 'Actions')
  document.body.append(invoker, menu)
  return { menu, items, invoker }
}

const active = () => document.activeElement

describe('useMenu', () => {
  it('fills in item roles and the host role, and takes the item roles back on unmount', async () => {
    const { menu, items } = render()
    expect(menu.getAttribute('role')).toBe('menu')
    expect(items.map((item) => item.getAttribute('role'))).toEqual(['menuitem', 'menuitem', 'menuitem'])
    menu.remove()
    await frame()
    expect(items[0]!.hasAttribute('role')).toBe(false)
  })

  it('arrows from the menu itself pick an item; typeahead and activation with a cancelable select', async () => {
    const { menu, items, invoker } = render()
    await userEvent.click(invoker)
    await expect.poll(() => menu.matches(':popover-open')).toBe(true)
    menu.focus()
    await userEvent.keyboard('{ArrowDown}')
    expect(active()).toBe(items[0])
    // Disabled items (aria-disabled) stay reachable.
    await userEvent.keyboard('{End}')
    expect(active()).toBe(items[2])
    await userEvent.keyboard('o')
    expect(active()).toBe(items[0])
    const selected: unknown[] = []
    menu.addEventListener('select', (event) => selected.push((event as CustomEvent).detail.value))
    await userEvent.keyboard('{Enter}')
    expect(selected).toEqual(['Open'])
    await expect.poll(() => menu.matches(':popover-open')).toBe(false)
  })

  it('disabled items stay focusable and do nothing', async () => {
    const { menu, items, invoker } = render()
    await userEvent.click(invoker)
    const selected: unknown[] = []
    menu.addEventListener('select', () => selected.push(true))
    items[2]!.click()
    expect(selected).toEqual([])
    expect(menu.matches(':popover-open')).toBe(true)
  })

  it('ignores a pointermove at the point where the pointer rested when the menu opened', async () => {
    const { menu, items, invoker } = render()
    await userEvent.click(invoker)
    await expect.poll(() => menu.matches(':popover-open')).toBe(true)
    menu.focus()
    const box = items[1]!.getBoundingClientRect()
    const at = (x: number, y: number) =>
      items[1]!.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, composed: true, pointerType: 'mouse', clientX: x, clientY: y }))
    // Where the pointer rests (the click on the invoker): not a movement.
    const rest = lastPointer()!
    at(rest.x, rest.y)
    expect(active()).toBe(menu)
    at(box.left + 5, box.top + 5)
    expect(active()).toBe(items[1])
  })

  it("'first-move' ignores the first move after opening wherever it is", async () => {
    const { menu, items, invoker } = render({ resting: 'first-move' })
    await userEvent.click(invoker)
    await expect.poll(() => menu.matches(':popover-open')).toBe(true)
    menu.focus()
    const box = items[0]!.getBoundingClientRect()
    const at = (x: number) =>
      items[0]!.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, composed: true, pointerType: 'mouse', clientX: x, clientY: box.top + 5 }))
    at(box.left + 5)
    expect(active()).toBe(menu)
    at(box.left + 7)
    expect(active()).toBe(items[0])
  })

  it('openMenu records the opener before the menu shows, so a lazy submenu is in the tree at once', async () => {
    const { menu, items, invoker } = render()
    const sub = h('div', { popover: 'auto', id: 'sub' }, h('button', {}, 'Inner'))
    menus.add(sub)
    document.body.append(sub)
    await userEvent.click(invoker)
    let opener: Element | null | undefined
    sub.addEventListener('beforetoggle', () => (opener = openers.get(sub)), { once: true })
    openMenu(sub, items[0]!, 'first')
    expect(opener).toBe(items[0])
    expect(rootOf(sub)).toBe(menu)
    expect(active()?.textContent).toBe('Inner')
  })
})

describe('safe area', () => {
  it('covers the path from the item to the submenu, and nothing behind the pointer', () => {
    const polygon = safeArea({ x: 100, y: 50 }, new DOMRect(200, 20, 100, 120))
    expect(inPolygon({ x: 150, y: 60 }, polygon)).toBe(true)
    expect(inPolygon({ x: 150, y: 90 }, polygon)).toBe(true)
    expect(inPolygon({ x: 250, y: 130 }, polygon)).toBe(true)
    expect(inPolygon({ x: 80, y: 50 }, polygon)).toBe(false)
    expect(inPolygon({ x: 150, y: 10 }, polygon)).toBe(false)
  })
})
