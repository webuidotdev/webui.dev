import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { nextTick } from '../../../src/reactivity'
import {
  formatShortcut,
  isEditableTarget,
  matchesShortcut,
  parseShortcut,
  parseShortcuts,
  useHotkeys,
} from '../../../src/controllers/hotkeys'
import { formatShortcut as formatFromModule } from '../../../src/controllers/hotkeys-format'
import * as hotkeysModule from '../../../src/modules/hotkeys'
import { destroy, init } from '../../../src/modules/hotkeys'
import { cleanup, h, inScope } from './harness'

afterEach(() => {
  destroy()
  cleanup()
})

function press(target: EventTarget, key: string, options: KeyboardEventInit = {}) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, composed: true, ...options })
  target.dispatchEvent(event)
  return event
}

/** An undispatched key press, for matching. */
const k = (options: KeyboardEventInit) => new KeyboardEvent('keydown', options)

describe('shortcut parsing and formatting', () => {
  it('parses aria-keyshortcuts combinations and lists', () => {
    expect(parseShortcut('Control+Shift+P')).toMatchObject({ key: 'p', control: true, shift: true, alt: false, meta: false })
    expect(parseShortcut('Shift+Plus')).toMatchObject({ key: '+', shift: true })
    expect(parseShortcut('Control++')).toMatchObject({ key: '+', control: true })
    expect(parseShortcut('Space')).toMatchObject({ key: ' ' })
    expect(parseShortcut('Shift')).toBe(null)
    expect(parseShortcuts('Meta+K Control+K /').map((shortcut) => shortcut.key)).toEqual(['k', 'k', '/'])
  })

  it('formats for Apple platforms and the others', () => {
    expect(formatShortcut('Meta+K', { apple: true })).toBe('⌘K')
    expect(formatShortcut('Meta+K', { apple: false })).toBe('Ctrl+K')
    expect(formatShortcut('Control+Shift+P', { apple: true })).toBe('⌃⇧P')
    expect(formatShortcut('Control+Shift+P', { apple: false })).toBe('Ctrl+Shift+P')
    expect(formatShortcut('Alt+ArrowDown', { apple: true })).toBe('⌥↓')
    expect(formatShortcut('Alt+ArrowDown', { apple: false })).toBe('Alt+↓')
    expect(formatShortcut('Shift+Meta+Enter', { apple: true })).toBe('⇧⌘↩')
    expect(formatShortcut('Escape', { apple: false })).toBe('Esc')
    expect(formatShortcut('Control+Plus', { apple: false })).toBe('Ctrl+Plus')
    expect(formatShortcut('F2', { apple: false })).toBe('F2')
    expect(formatShortcut('/ Meta+K', { apple: true })).toBe('/')
    expect(formatShortcut('')).toBe('')
  })

  it('keeps formatting in its own module, re-exported where it was', () => {
    // Matching code (useHotkeys, matchesShortcut) doesn't import the label tables.
    expect(formatShortcut).toBe(formatFromModule)
    expect(hotkeysModule.formatShortcut).toBe(formatFromModule)
  })

  it('matches key presses, mapping Meta to Control off Apple platforms', () => {
    expect(matchesShortcut(k({ key: 'k', metaKey: true }), 'Meta+K', { apple: true })).toBe(true)
    expect(matchesShortcut(k({ key: 'k', ctrlKey: true }), 'Meta+K', { apple: true })).toBe(false)
    expect(matchesShortcut(k({ key: 'k', ctrlKey: true }), 'Meta+K', { apple: false })).toBe(true)
    expect(matchesShortcut(k({ key: 'K', ctrlKey: true, shiftKey: true }), 'Control+Shift+K', { apple: false })).toBe(true)
    expect(matchesShortcut(k({ key: 'k', ctrlKey: true, shiftKey: true }), 'Control+K', { apple: false })).toBe(false)
    // Option on macOS types a symbol; the physical key still matches.
    expect(matchesShortcut(k({ key: '˚', code: 'KeyK', altKey: true }), 'Alt+K', { apple: true })).toBe(true)
    // Non-Latin layouts match by physical key too.
    expect(matchesShortcut(k({ key: 'л', code: 'KeyK', metaKey: true }), 'Meta+K', { apple: true })).toBe(true)
    // Symbols typed with Shift match without it.
    expect(matchesShortcut(k({ key: '?', code: 'Slash', shiftKey: true }), '?', { apple: false })).toBe(true)
    expect(matchesShortcut(k({ key: ' ' }), 'Space', { apple: false })).toBe(true)
  })

  it('knows which targets take text', () => {
    expect(isEditableTarget(h('input'))).toBe(true)
    expect(isEditableTarget(h('input', { type: 'checkbox' }))).toBe(false)
    expect(isEditableTarget(h('textarea'))).toBe(true)
    expect(isEditableTarget(h('button'))).toBe(false)
    const editor = h('div', { contenteditable: '' })
    document.body.append(editor)
    expect(isEditableTarget(editor)).toBe(true)
  })
})

describe('webui.dev/hotkeys', () => {
  it('clicks buttons and focuses fields on their shortcut', () => {
    const onClick = vi.fn<(event: MouseEvent) => void>()
    const button = h('button', { 'aria-keyshortcuts': 'Meta+K' }, 'Search')
    button.addEventListener('click', onClick)
    const field = h('input', { 'aria-keyshortcuts': '/', 'aria-label': 'Filter' })
    document.body.append(button, field)
    init({ apple: false })

    const event = press(document.body, 'k', { ctrlKey: true })
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(event.defaultPrevented).toBe(true)

    press(document.body, '/')
    expect(document.activeElement).toBe(field)
  })

  it('ignores single keys while typing, but not combinations with a command modifier', () => {
    const onClick = vi.fn<(event: MouseEvent) => void>()
    const button = h('button', { 'aria-keyshortcuts': 'N Meta+Enter' }, 'New')
    button.addEventListener('click', onClick)
    const input = h('input', { 'aria-label': 'Title' })
    document.body.append(button, input)
    init({ apple: true })
    input.focus()
    expect(press(input, 'n').defaultPrevented).toBe(false)
    expect(onClick).not.toHaveBeenCalled()
    press(input, 'Enter', { metaKey: true })
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('tracks added, changed and removed elements', async () => {
    const onClick = vi.fn<(event: MouseEvent) => void>()
    init({ apple: true })
    const button = h('button', {}, 'Share')
    button.addEventListener('click', onClick)
    document.body.append(button)
    press(document.body, 's', { metaKey: true })
    expect(onClick).not.toHaveBeenCalled()

    button.setAttribute('aria-keyshortcuts', 'Meta+S')
    await nextTick()
    press(document.body, 's', { metaKey: true })
    expect(onClick).toHaveBeenCalledTimes(1)

    button.setAttribute('aria-keyshortcuts', 'Meta+E')
    await nextTick()
    press(document.body, 's', { metaKey: true })
    press(document.body, 'e', { metaKey: true })
    expect(onClick).toHaveBeenCalledTimes(2)

    button.remove()
    await nextTick()
    press(document.body, 'e', { metaKey: true })
    expect(onClick).toHaveBeenCalledTimes(2)
  })

  it('skips disabled, hidden and inert elements, and everything behind a modal dialog', () => {
    const calls: string[] = []
    const make = (name: string, attributes: Record<string, string | boolean> = {}) => {
      const button = h('button', { 'aria-keyshortcuts': 'Alt+P', ...attributes }, name)
      button.addEventListener('click', () => calls.push(name))
      return button
    }
    document.body.append(make('disabled', { disabled: true }), make('aria', { 'aria-disabled': 'true' }), make('hidden', { hidden: true }))
    document.body.append(h('div', { inert: true }, make('inert')), make('visible'))
    init({ apple: false })
    press(document.body, 'p', { altKey: true, code: 'KeyP' })
    expect(calls).toEqual(['visible'])

    const inside = make('modal')
    const dialog = h('dialog', { 'aria-label': 'Dialog' }, inside)
    document.body.append(dialog)
    dialog.showModal()
    inside.focus()
    press(inside, 'p', { altKey: true, code: 'KeyP' })
    expect(calls).toEqual(['visible', 'modal'])
    dialog.close()
  })

  it('does nothing after destroy, and init is idempotent', () => {
    const onClick = vi.fn<(event: MouseEvent) => void>()
    const button = h('button', { 'aria-keyshortcuts': 'Alt+X' }, 'Cut')
    button.addEventListener('click', onClick)
    document.body.append(button)
    const stop = init({ apple: false })
    init({ apple: false })
    press(document.body, 'x', { altKey: true, code: 'KeyX' })
    expect(onClick).toHaveBeenCalledTimes(1)
    stop()
    press(document.body, 'x', { altKey: true, code: 'KeyX' })
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('reacts to real key presses', { retry: 2 }, async () => {
    const onClick = vi.fn<(event: MouseEvent) => void>()
    const button = h('button', { 'aria-keyshortcuts': 'Shift+?' }, 'Help')
    button.addEventListener('click', onClick)
    document.body.append(button)
    init()
    await userEvent.click(document.body)
    await userEvent.keyboard('{Shift>}?{/Shift}')
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})

describe('useHotkeys', () => {
  it('runs the handler of the first matching combination', () => {
    const open = vi.fn<(event: KeyboardEvent) => void>()
    const close = vi.fn<(event: KeyboardEvent) => void>()
    inScope(() => useHotkeys({ 'Meta+K': open, 'Escape Shift+Escape': close }, { apple: false }))
    const event = press(document.body, 'k', { ctrlKey: true })
    expect(open).toHaveBeenCalledTimes(1)
    expect(event.defaultPrevented).toBe(true)
    press(document.body, 'Escape', { shiftKey: true })
    expect(close).toHaveBeenCalledTimes(1)
    press(document.body, 'k', { ctrlKey: true, repeat: true })
    expect(open).toHaveBeenCalledTimes(1)
  })

  it('listens on a target and stops with its scope', () => {
    const handler = vi.fn<(event: KeyboardEvent) => void>()
    const panel = h('div', { tabindex: '-1' })
    document.body.append(panel)
    const { stop } = inScope(() => useHotkeys({ j: handler }, { target: panel }))
    press(document.body, 'j')
    expect(handler).not.toHaveBeenCalled()
    press(panel, 'j')
    expect(handler).toHaveBeenCalledTimes(1)
    stop()
    press(panel, 'j')
    expect(handler).toHaveBeenCalledTimes(1)
  })
})
