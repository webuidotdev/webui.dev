import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { nextTick, ref } from '../../../src/reactivity'
import { useRovingFocus, type RovingFocusOptions } from '../../../src/controllers/roving-focus'
import { cleanup, h, inScope } from './harness'

afterEach(cleanup)

function toolbar(options: RovingFocusOptions = {}, attributes: Record<string, string> = {}) {
  const buttons = ['Bold', 'Italic', 'Underline', 'Strike'].map((label) => h('button', { type: 'button' }, label))
  buttons[2]!.disabled = true
  const container = h('div', { role: 'toolbar', 'aria-label': 'Format', ...attributes }, ...buttons)
  document.body.append(container)
  const items = ref(buttons)
  const onFocusChange = vi.fn<(index: number, item: HTMLElement) => void>()
  const { result } = inScope(() => useRovingFocus(container, items, { onFocusChange, ...options }))
  const tabindexes = () => buttons.map((button) => button.getAttribute('tabindex'))
  return { container, buttons, items, onFocusChange, tabindexes, ...result }
}

function press(target: Element, key: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(event)
  return event
}

describe('useRovingFocus', () => {
  it('leaves one tab stop on the first enabled item', () => {
    const { tabindexes, active } = toolbar()
    expect(tabindexes()).toEqual(['0', '-1', '-1', '-1'])
    expect(active.value).toBe(0)
  })

  it('starts on the item marked current, selected or checked', () => {
    const buttons = ['One', 'Two', 'Three'].map((label) => h('button', {}, label))
    buttons[1]!.setAttribute('aria-selected', 'true')
    const container = h('div', {}, ...buttons)
    document.body.append(container)
    const { result } = inScope(() => useRovingFocus(container, buttons))
    expect(result.active.value).toBe(1)
    expect(buttons.map((button) => button.tabIndex)).toEqual([-1, 0, -1])
  })

  it('moves with arrow keys, skips disabled items, wraps, and supports Home/End', async () => {
    const { buttons, tabindexes, onFocusChange } = toolbar({ orientation: 'horizontal' })
    const key = (value: string) => press(document.activeElement!, value)
    buttons[0]!.focus()
    expect(key('ArrowRight').defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(buttons[1])
    expect(onFocusChange).toHaveBeenLastCalledWith(1, buttons[1])
    key('ArrowRight')
    expect(document.activeElement).toBe(buttons[3])
    key('ArrowRight')
    expect(document.activeElement).toBe(buttons[0])
    key('ArrowLeft')
    expect(document.activeElement).toBe(buttons[3])
    key('Home')
    expect(document.activeElement).toBe(buttons[0])
    key('End')
    expect(document.activeElement).toBe(buttons[3])
    await nextTick()
    expect(tabindexes()).toEqual(['-1', '-1', '-1', '0'])
  })

  it('handles real key presses', { retry: 2 }, async () => {
    const { buttons } = toolbar()
    await userEvent.click(buttons[0]!)
    await userEvent.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(buttons[1])
  })

  it('swaps left and right in right-to-left layouts', () => {
    const { buttons } = toolbar({}, { dir: 'rtl' })
    buttons[0]!.focus()
    expect(press(buttons[0]!, 'ArrowLeft').defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(buttons[1])
    press(buttons[1]!, 'ArrowRight')
    expect(document.activeElement).toBe(buttons[0])
  })

  it('takes rtl as an option too', () => {
    const { buttons } = toolbar({ rtl: true })
    buttons[0]!.focus()
    press(buttons[0]!, 'ArrowLeft')
    expect(document.activeElement).toBe(buttons[1])
  })

  it('respects orientation and leaves other keys alone', () => {
    const { buttons } = toolbar({ orientation: 'vertical' })
    buttons[0]!.focus()
    expect(press(buttons[0]!, 'ArrowRight').defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(buttons[0])
    press(buttons[0]!, 'ArrowDown')
    expect(document.activeElement).toBe(buttons[1])
    press(buttons[1]!, 'ArrowUp')
    expect(document.activeElement).toBe(buttons[0])
    expect(press(buttons[0]!, 'ArrowDown', { shiftKey: true }).defaultPrevented).toBe(false)
  })

  it('stops at the ends without looping, and lets the page scroll', () => {
    const { buttons } = toolbar({ loop: false })
    buttons[3]!.focus()
    const event = press(buttons[3]!, 'ArrowRight')
    expect(event.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(buttons[3])
  })

  it('ignores keys from controls nested inside an item', () => {
    const input = h('input', { 'aria-label': 'Size' })
    const buttons = [h('button', {}, 'A'), h('button', {}, 'B')]
    const group = h('div', {}, buttons[0]!, input, buttons[1]!)
    document.body.append(group)
    inScope(() => useRovingFocus(group, buttons))
    input.focus()
    expect(press(input, 'ArrowRight').defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(input)
  })

  it('follows pointer focus and hands the tab stop on when items change', async () => {
    const { buttons, items, tabindexes, active, focus } = toolbar()
    buttons[3]!.focus()
    expect(active.value).toBe(3)
    await nextTick()
    expect(tabindexes()).toEqual(['-1', '-1', '-1', '0'])
    items.value = buttons.slice(0, 2)
    await nextTick()
    expect(active.value).toBe(1)
    expect(buttons[1]!.tabIndex).toBe(0)
    focus(0)
    expect(document.activeElement).toBe(buttons[0])
    active.value = 1
    await nextTick()
    expect(buttons.slice(0, 2).map((button) => button.tabIndex)).toEqual([-1, 0])
  })

  it('handles keys on the container itself with containerKeys', () => {
    const { container, buttons } = toolbar({ containerKeys: true, orientation: 'horizontal' })
    container.tabIndex = -1
    container.focus()
    press(container, 'ArrowRight')
    expect(document.activeElement).toBe(buttons[0])
    container.focus()
    press(container, 'End')
    expect(document.activeElement).toBe(buttons[3])
    container.focus()
    const ignored = press(container, 'ArrowDown')
    expect(ignored.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(container)
  })

  it('leaves keys on the container alone by default', () => {
    const { container } = toolbar()
    container.tabIndex = -1
    container.focus()
    expect(press(container, 'ArrowRight').defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(container)
  })
})
