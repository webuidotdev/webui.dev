import { beforeAll, expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { stage, until, wait } from '../../test/stage.ts'
import closedby from './polyfill/closedby.ts'
import command from './polyfill/command.ts'
import focusgroup from './polyfill/focusgroup.ts'
import interestfor from './polyfill/interestfor.ts'
import { ready } from './polyfill.ts'
import { commands } from '../press/command.ts'

// Under a name of their own they work in every browser, also in one that has the real thing.
beforeAll(() => {
  command('x-commandfor')
  closedby('x-closedby')
  interestfor('x-interestfor')
  focusgroup('x-focusgroup')
})
const isOpen = (element: Element) => element.matches(':popover-open, [open]')

test('after them every browser has the same APIs', async () => {
  await ready
  expect('commandForElement' in HTMLButtonElement.prototype).toBe(true)
  expect('interestForElement' in HTMLButtonElement.prototype).toBe(true)
  expect('closedBy' in HTMLDialogElement.prototype).toBe(true)
})

test('command opens and closes, and a listener can say no', () => {
  const $ = stage(`<button id="a" command="show-modal" x-commandfor="d">A</button>
    <button id="b" command="toggle-popover" x-commandfor="p">B</button>
    <dialog id="d"><button command="close" x-commandfor="d" value="yes">Yes</button></dialog><p id="p" popover>P</p>`)
  const seen: string[] = []
  $('#p').addEventListener('command', (event) => {
    seen.push(event.command)
    if (seen.length === 3) event.preventDefault()
  })
  $('#a').click()
  expect($('#d').matches(':modal')).toBe(true)
  $('#d button').click()
  expect($<HTMLDialogElement>('#d').returnValue).toBe('yes')
  $('#b').click()
  expect(isOpen($('#p'))).toBe(true)
  $('#b').click()
  expect(isOpen($('#p'))).toBe(false)
  $('#b').click()
  expect(isOpen($('#p'))).toBe(false)
  expect(seen).toEqual(Array(3).fill('toggle-popover'))
})

test('closedby="any" closes on a press outside, "none" stays on Escape', async () => {
  const $ = stage(
    `<dialog id="d" x-closedby="any"><p id="in">Any</p></dialog><dialog id="n" x-closedby="none">None</dialog>`,
  )
  $<HTMLDialogElement>('#d').showModal()
  await userEvent.click($('#in'))
  expect(isOpen($('#d'))).toBe(true)
  // The place outside belongs to the dialog's backdrop.
  for (const type of ['pointerdown', 'pointerup', 'click'])
    $('#d').dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: 2, clientY: 2 }))
  expect(isOpen($('#d'))).toBe(false)
  $<HTMLDialogElement>('#n').showModal()
  await userEvent.keyboard('{Escape}')
  await wait(50)
  expect(isOpen($('#n'))).toBe(true)
  $<HTMLDialogElement>('#n').close()
})

test('interestfor opens on hover and on focus, stays over the hint, goes on Escape', async () => {
  const $ = stage(`<style>button { --interest-delay-start: 0s; --interest-delay-end: 0s }</style>
    <button id="a" x-interestfor="h">A</button><button id="b">B</button><p id="h" popover="manual">Hint</p>`)
  await userEvent.hover($('#a'))
  await until(() => isOpen($('#h')))
  expect($('#a').classList.contains('interest-source')).toBe(true)
  await userEvent.hover($('#b'))
  await until(() => !isOpen($('#h')))
  $('#a').focus()
  await until(() => isOpen($('#h')))
  await userEvent.keyboard('{Escape}')
  expect(isOpen($('#h'))).toBe(false)
})

test('a focusgroup is one stop for Tab, with arrows, roles and memory', async () => {
  const $ = stage(`<div x-focusgroup="menu" id="g"><button>A</button><button disabled>B</button><button>C</button></div>
    <button id="after">After</button>`)
  await wait(20)
  expect($('#g').role).toBe('menu')
  expect($('#g button').role).toBe('menuitem')
  $('#g button').focus()
  await userEvent.keyboard('{ArrowDown}')
  expect(document.activeElement?.textContent).toBe('C')
  await userEvent.keyboard('{ArrowDown}')
  expect(document.activeElement?.textContent).toBe('A')
  await userEvent.keyboard('{End}')
  expect(document.activeElement?.textContent).toBe('C')
  $('#after').focus()
  await wait(20)
  expect([...document.querySelectorAll('#g button')].map((item) => (item as HTMLElement).tabIndex)).toEqual([-1, 0, 0])
})

test('arrows follow the reading direction', async () => {
  const $ = stage(`<div dir="rtl" x-focusgroup="toolbar"><button>A</button><button>B</button></div>`)
  await wait(20)
  $('button').focus()
  await userEvent.keyboard('{ArrowLeft}')
  expect(document.activeElement?.textContent).toBe('B')
})

test('arrows move in a focusgroup of your own', async () => {
  const $ = stage('<div focusgroup="toolbar" aria-label="T"><button>A</button><button id="b">B</button></div>')
  await wait(50)
  $('button').focus()
  await userEvent.keyboard('{ArrowRight}')
  await until(() => document.activeElement === $('#b'))
})

test('a second copy of the library changes nothing', async () => {
  const again: string = '../press/command.ts?copy'
  const copy = (await import(/* @vite-ignore */ again)) as typeof import('../press/command.ts')
  expect(copy.commands).toBe(commands)
  const $ = stage(
    '<input id="n" type="number" value="1" aria-label="N"><button command="--step-up" commandfor="n">+</button>',
  )
  $('button').click()
  await wait(20)
  expect($<HTMLInputElement>('#n').value).toBe('2')
})
