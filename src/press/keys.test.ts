import { expect, test } from 'vite-plus/test'
import { cdp, server, userEvent } from 'vite-plus/test/browser'
import { stage, until, wait } from '../../test/stage.ts'
import { hotkey } from './keys.ts'

const apple = /Mac|iP/.test(navigator.platform)
const meta = apple ? 'Meta' : 'Control'

/** What was pressed, by its text. */
const pressed = () => {
  const texts: string[] = []
  document.body.firstElementChild!.addEventListener('click', ({ target }) => texts.push((target as Element).id))
  return texts
}
/** A key of a keyboard that this machine doesn't have. */
const type = (key: string, init: KeyboardEventInit = {}, target: Element = document.body) => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, composed: true, cancelable: true, ...init })
  target.dispatchEvent(event)
  return event.defaultPrevented
}

test('a key focuses a field and presses a button', async () => {
  const $ = stage(
    '<div><input id="s" aria-keyshortcuts="/"><button id="a" aria-keyshortcuts="Control+J">A</button></div>',
  )
  const texts = pressed()
  await userEvent.keyboard('/')
  expect(document.activeElement).toBe($('#s'))
  expect($<HTMLInputElement>('#s').value).toBe('')
  await userEvent.keyboard('{Control>}j{/Control}')
  expect(texts).toEqual(['a'])
})

test('Meta is the command key of this computer, for a screen reader too', async () => {
  const $ = stage('<div><button id="a" aria-keyshortcuts="Meta+K">A</button></div>')
  const texts = pressed()
  await until(() => $('#a').ariaKeyShortcuts === `${meta}+K`)
  await userEvent.keyboard(`{${meta}>}k{/${meta}}`)
  expect(texts).toEqual(['a'])
})

test('a letter does nothing while the user types, nor when the target is hidden', async () => {
  const $ = stage(`<div><input id="t"><button id="a" aria-keyshortcuts="k">A</button>
    <button aria-keyshortcuts="j" hidden>B</button><button id="c" aria-keyshortcuts="F2 Escape">C</button></div>`)
  const texts = pressed()
  $('#t').focus()
  await userEvent.keyboard('k')
  await userEvent.keyboard('{F2}{Escape}')
  expect($<HTMLInputElement>('#t').value).toBe('k')
  expect(texts).toEqual(['c', 'c'])
  $('#t').blur()
  await userEvent.keyboard('jk')
  expect(texts).toEqual(['c', 'c', 'a'])
})

test('a field in the shadow of another element is a field as well', () => {
  const $ = stage('<div><button id="a" aria-keyshortcuts="k">A</button><p id="host"></p></div>')
  const texts = pressed()
  const input = document.createElement('input')
  $('#host').attachShadow({ mode: 'open' }).append(input)
  expect(type('k', {}, input)).toBe(false)
  expect(texts).toEqual([])
})

test('undo, copy and paste stay with the text, other shortcuts work from a field', () => {
  const $ = stage(`<div><textarea></textarea><button id="undo" aria-keyshortcuts="Control+Z">Undo</button>
    <button id="send" aria-keyshortcuts="Control+Enter">Send</button></div>`)
  const texts = pressed()
  const area = $('textarea')
  expect(type('z', { ctrlKey: true }, area)).toBe(false)
  expect(type('Enter', { ctrlKey: true }, area)).toBe(true)
  expect(type('z', { ctrlKey: true })).toBe(true)
  expect(texts).toEqual(['send', 'undo'])
})

test('it is the same key in another alphabet, with Option and on a French keyboard', () => {
  stage(`<div><button id="k" aria-keyshortcuts="Control+K">K</button><button id="alt" aria-keyshortcuts="Alt+K">Alt</button>
    <button id="one" aria-keyshortcuts="1">1</button><button id="comma" aria-keyshortcuts="Control+,">,</button></div>`)
  const texts = pressed()
  type('л', { code: 'KeyK', ctrlKey: true })
  type('˚', { code: 'KeyK', altKey: true })
  type('&', { code: 'Digit1' })
  type('б', { code: 'Comma', ctrlKey: true })
  expect(texts).toEqual(['k', 'alt', 'one', 'comma'])
  // A Latin letter counts as it is printed, wherever it lies: this is A on a French keyboard.
  expect(type('a', { code: 'KeyQ' })).toBe(false)
  // AltGr types a letter here, it is not a shortcut.
  expect(type('ķ', { code: 'KeyK', ctrlKey: false, modifierAltGraph: true })).toBe(false)
})

test('a sign works however it is typed, and both ways to write it are right', () => {
  stage(`<div><button id="a" aria-keyshortcuts="?">A</button><button id="b" aria-keyshortcuts="Shift+1">B</button>
    <button id="c" aria-keyshortcuts="alt+shift+p control+Plus">C</button></div>`)
  const texts = pressed()
  type('?', { code: 'Slash', shiftKey: true })
  type('!', { code: 'Digit1', shiftKey: true })
  type('P', { code: 'KeyP', shiftKey: true, altKey: true })
  type('+', { code: 'Equal', shiftKey: true, ctrlKey: true })
  expect(texts).toEqual(['a', 'b', 'c', 'c'])
  document.querySelector('#a')!.ariaKeyShortcuts = 'Shift+/'
  type('?', { code: 'Slash', shiftKey: true })
  expect(texts.at(-1)).toBe('a')
})

test('the closest to the focus is pressed, so a key acts on the row that has the focus', () => {
  const $ = stage(`<ul><li id="one"><button id="a" aria-keyshortcuts="e">Archive</button></li>
    <li id="two"><a href="#x">Two</a><button id="b" aria-keyshortcuts="e">Archive</button></li></ul>`)
  const texts = pressed()
  type('e', {}, $('a'))
  expect(texts).toEqual(['b'])
  // Without a focus it could be any row. The first one gets the focus, the next press presses it.
  type('e')
  expect(texts).toEqual(['b'])
  expect(document.activeElement).toBe($('#a'))
  type('e', {}, $('#a'))
  expect(texts).toEqual(['b', 'a'])
})

test('Enter and the arrows stay with what has the focus', () => {
  const $ = stage(`<div><button id="other">Other</button><button id="ok" aria-keyshortcuts="Enter">OK</button>
    <button id="next" aria-keyshortcuts="ArrowRight">Next</button>
    <span focusgroup="toolbar" aria-label="Format"><button id="bold">B</button></span></div>`)
  const texts = pressed()
  expect(type('Enter', {}, $('#other'))).toBe(false)
  expect(type('ArrowRight', {}, $('#bold'))).toBe(false)
  type('Enter')
  type('ArrowRight', {}, $('#next'))
  expect(texts).toEqual(['ok', 'next'])
})

const menu = (button: string) =>
  stage(`<div>${button}</div>
    <div id="m" popover><div focusgroup="menu"><button id="rename" aria-keyshortcuts="F2">Rename <kbd></kbd></button>
    <button id="off" aria-keyshortcuts="F3" disabled>Off</button></div></div>`)

test('an item of a closed menu works, as in every app on a computer', () => {
  const $ = menu('<button commandfor="m" command="toggle-popover">File</button>')
  const texts: string[] = []
  $('#m').addEventListener('click', ({ target }) => texts.push((target as Element).id))
  type('F2')
  type('F3')
  expect(texts).toEqual(['rename'])
})

test('the menu of a row has to be open, so it is clear which row is meant', async () => {
  const $ = menu('<ul><li>Uno <button id="more" commandfor="m" command="toggle-popover">More</button></li></ul>')
  let clicks = 0
  $('#m').addEventListener('click', () => clicks++)
  expect(type('F2')).toBe(false)
  $('#more').click()
  await until(() => $('#m').matches(':popover-open'))
  type('F2', {}, $('#rename'))
  expect(clicks).toBe(1)
  await until(() => !$('#m').matches(':popover-open'))
})

test('Escape closes what is open before it does anything else', async () => {
  const $ = stage(`<div><button id="back" aria-keyshortcuts="Escape">Back</button></div><p id="p" popover>Details</p>`)
  const texts = pressed()
  $('#p').showPopover()
  await userEvent.keyboard('{Escape}')
  expect(texts).toEqual([])
  await until(() => !$('#p').matches(':popover-open'))
  await userEvent.keyboard('{Escape}')
  expect(texts).toEqual(['back'])
})

test('only the open dialog listens', () => {
  const $ = stage(`<div><button id="a" aria-keyshortcuts="Control+S">A</button>
    <dialog aria-label="D"><button id="b" aria-keyshortcuts="Control+S">B</button></dialog></div>`)
  const texts = pressed()
  $<HTMLDialogElement>('dialog').showModal()
  type('s', { ctrlKey: true })
  $<HTMLDialogElement>('dialog').close()
  type('s', { ctrlKey: true })
  expect(texts).toEqual(['b', 'a'])
})

test('--single-keys: 0 turns off keys that a voice could press by accident', () => {
  const $ = stage(`<div style="--single-keys: 0"><button id="a" aria-keyshortcuts="n Control+N">New</button>
    <button id="b" aria-keyshortcuts="F2">Rename</button></div>`)
  const texts = pressed()
  type('n')
  type('N', { shiftKey: true })
  expect(texts).toEqual([])
  type('n', { ctrlKey: true })
  type('F2')
  $('div').style.setProperty('--single-keys', '1')
  type('n')
  expect(texts).toEqual(['a', 'b', 'a'])
})

test('an empty <kbd> shows the keys of this computer: in a button, a label and a hint', async () => {
  const $ = stage(`<button interestfor="h" aria-keyshortcuts="Meta+Shift+k F1">Find <kbd id="one"></kbd></button>
    <span id="h" popover="hint">Find <kbd id="two"></kbd></span>
    <label>Port <kbd id="three"></kbd><input aria-keyshortcuts="/"></label><kbd id="four">Tab</kbd>`)
  await until(() => $('#three').textContent)
  const label = apple ? '⇧⌘K' : 'Ctrl+Shift+K'
  expect(['#one', '#two', '#three', '#four'].map((id) => $(id).textContent)).toEqual([label, label, '/', 'Tab'])
  // A screen reader hears it from the attribute, so it is not a part of the name.
  expect($('#one').ariaHidden).toBe('true')
  expect($('button').hasAttribute('aria-describedby')).toBe(false)
  // The person has chosen another key.
  $('button').ariaKeyShortcuts = 'Alt+PageDown'
  await until(() => $('#two').textContent === (apple ? '⌥PageDown' : 'Alt+PageDown'))
})

test('the label is the one of a Mac on a Mac', async () => {
  expect(hotkey('control+alt+ArrowUp')).toBe(apple ? '⌃⌥↑' : 'Ctrl+Alt+↑')
  if (apple) return
  Object.defineProperty(navigator, 'platform', { value: 'MacIntel', configurable: true })
  const address = './keys.ts?mac'
  const mac = (await import(/* @vite-ignore */ address)) as typeof import('./keys.ts')
  Reflect.deleteProperty(navigator, 'platform')
  expect(['Meta+K', 'Shift+Meta+Enter', 'Control++', '?'].map(mac.hotkey)).toEqual(['⌘K', '⇧⌘↩', '⌃+', '?'])
})

test.skipIf(server.browser !== 'chromium')('a phone without a keyboard shows no keys', async () => {
  const send = (method: string, params: object) =>
    (cdp() as unknown as { send(method: string, params: object): Promise<unknown> }).send(method, params)
  const $ = stage('<button aria-keyshortcuts="n">New <kbd></kbd></button>')
  await until(() => $('kbd').textContent)
  expect($('kbd').checkVisibility()).toBe(true)
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  await wait(50)
  expect($('kbd').checkVisibility()).toBe(matchMedia('(any-pointer: fine)').matches)
  await send('Emulation.setTouchEmulationEnabled', { enabled: false })
})
