import { expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { next, point, stage, until, wait } from '../../test/stage.ts'

const more = '<button class="more" commandfor="m" command="toggle-popover">⋯</button>'
const popover = '<div id="m" popover focusgroup="menu"><button>Open</button></div>'
const list = (row = `<span class="grow">Photo</span>${more}`) =>
  stage(`<ul class="card" style="inline-size: 360px"><li id="row" style="block-size: 160px">${row}</li></ul>${popover}`)
const isOpen = ($: ReturnType<typeof stage>) => $('#m').matches(':popover-open')
const rightClick = (on: Element) =>
  on.dispatchEvent(new PointerEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 60, clientY: 80 }))
const choices = ($: ReturnType<typeof stage>) => {
  const chosen: string[] = []
  $('#m').addEventListener('click', ({ target }) => chosen.push((target as Element).textContent))
  return chosen
}

test('a right click in the row opens the menu of its button, at the pointer', async () => {
  const $ = list()
  await wait(0)
  await userEvent.click($('#row'), { button: 'right', position: { x: 60, y: 80 } })
  await until(() => isOpen($))
  const box = $('#row').getBoundingClientRect()
  const menu = $('#m').getBoundingClientRect()
  expect(Math.abs(menu.left - box.left - 60)).toBeLessThan(12)
  expect(Math.abs(menu.top - box.top - 80)).toBeLessThan(12)
})

test('it is a press of the button: the same command, the same source', async () => {
  const $ = list()
  await wait(0)
  const command = next<CommandEvent>('command')
  const toggle = next<ToggleEvent>('toggle')
  rightClick($('#row'))
  expect((await command).source).toBe($('.more'))
  expect((await toggle).source).toBe($('.more'))
})

test('leaves nothing behind when it closes, and the button opens it at the button again', async () => {
  const $ = list()
  await wait(0)
  rightClick($('#row'))
  await until(() => isOpen($))
  expect(document.body.childElementCount).toBe(3)
  $('#m').hidePopover()
  await until(() => document.body.childElementCount === 2)
  $('.more').click()
  // Under the button, as soon as it is drawn.
  await until(() => Math.abs($('#m').getBoundingClientRect().top - $('.more').getBoundingClientRect().bottom) < 12)
})

test('a row of a table does the same', async () => {
  const $ = stage(`<table><tr id="row"><td>Photo</td><td>${more}</td></tr></table>${popover}`)
  await wait(0)
  rightClick($('td'))
  await until(() => isOpen($))
})

test('in a drawer it opens above the drawer, which stays open', async () => {
  const $ = stage(`<div id="s" popover class="drawer"><ul class="card"><li id="row">Photo ${more}</li></ul></div>
    ${popover}`)
  await wait(0)
  $('#s').showPopover()
  rightClick($('#row'))
  await until(() => isOpen($))
  expect($('#s').matches(':popover-open')).toBe(true)
})

test('in a dialog it opens at the pointer too', async () => {
  const $ = stage(`<dialog id="d"><ul class="card"><li id="row">Photo ${more}</li></ul>${popover}</dialog>`)
  await wait(0)
  ;($('#d') as HTMLDialogElement).showModal()
  rightClick($('#row'))
  await until(() => isOpen($))
  const { left, top } = $('#m').getBoundingClientRect()
  expect(Math.abs(left - 60)).toBeLessThan(12)
  expect(Math.abs(top - 80)).toBeLessThan(12)
})

test('a finger holds, slides to an item and lets go on it', async () => {
  const $ = list()
  await wait(0)
  const chosen = choices($)
  point('pointerdown', $('#row'))
  await until(() => isOpen($))
  point('pointermove', $('#m button'))
  expect(document.activeElement).toBe($('#m button'))
  point('pointerup', $('#m button'))
  expect(chosen).toEqual(['Open'])
  await until(() => !isOpen($))
})

test('a mouse does the same with its main button, and selects no text on the way', async () => {
  const $ = list()
  await wait(0)
  const chosen = choices($)
  const text = $('.grow').firstChild!
  const selects = () => text.dispatchEvent(new Event('selectstart', { bubbles: true, cancelable: true }))
  // What a real press leaves behind.
  getSelection()!.collapse(text, 2)
  point('pointerdown', $('.grow'), { pointerType: 'mouse' })
  expect(selects()).toBe(true)
  await until(() => isOpen($))
  expect(getSelection()!.rangeCount).toBe(0)
  expect(selects()).toBe(false)
  point('pointermove', $('#m button'), { pointerType: 'mouse' })
  point('pointerup', $('#m button'), { pointerType: 'mouse' })
  expect(chosen).toEqual(['Open'])
  expect(selects()).toBe(true)
})

test('a mouse that holds a swipe row and slides to an item leaves the row where it is', async () => {
  const $ = list(
    `<swipe-actions><span class="grow">Maya Chen</span>${more}<button slot="trailing">Delete</button></swipe-actions>`,
  )
  await wait(50)
  const chosen = choices($)
  point('pointerdown', $('.grow'), { pointerType: 'mouse' })
  const { width } = $('swipe-actions').getBoundingClientRect()
  await until(() => isOpen($))
  expect($('swipe-actions').getBoundingClientRect().width).toBe(width)
  for (const x of [-60, -30, 0]) point('pointermove', $('#m button'), { pointerType: 'mouse', x })
  point('pointerup', $('#m button'), { pointerType: 'mouse' })
  expect(chosen).toEqual(['Open'])
  await wait(300)
  expect($('swipe-actions').matches(':state(open)')).toBe(false)
})

test('the button itself answers once', async () => {
  const $ = list()
  await wait(0)
  const chosen = choices($)
  for (const pointerType of ['touch', 'mouse']) {
    point('pointerdown', $('.more'), { pointerType })
    await until(() => isOpen($))
    await wait(500)
    point('pointerup', $('#m button'), { pointerType })
    await until(() => !$('#m').checkVisibility())
    // The click that ended the gesture is swallowed until the next task.
    await wait(0)
  }
  expect(chosen).toEqual(['Open', 'Open'])
})

test('a right click on a link or in a field is the browser’s, a hold on the link is ours', async () => {
  const $ = list(`<a href="#photo">Photo</a><input>${more}`)
  await wait(0)
  // Not prevented, so the browser opens its own menu.
  expect(rightClick($('#row a'))).toBe(true)
  expect(rightClick($('#row input'))).toBe(true)
  expect(isOpen($)).toBe(false)
  point('pointerdown', $('#row a'))
  await until(() => isOpen($))
  point('pointerup', $('#row a'))
  await wait(0)
})

test('a row with two menus leaves them to their buttons', async () => {
  const $ = list(`Photo ${more}<button commandfor="n" command="toggle-popover">Share</button>
    <div id="n" popover focusgroup="menu"><button>Mail</button></div>`)
  await wait(0)
  expect(rightClick($('#row'))).toBe(true)
  expect(isOpen($)).toBe(false)
})

test('of two rows, one in the other, the inner one answers', async () => {
  const $ = list(`Album ${more}<ul><li id="inner">Photo
      <button commandfor="n" command="toggle-popover">⋯</button></li></ul>
    <div id="n" popover focusgroup="menu"><button>Mail</button></div>`)
  await wait(0)
  rightClick($('#inner'))
  await until(() => $('#n').matches(':popover-open'))
  expect(isOpen($)).toBe(false)
  $('#n').hidePopover()
  point('pointerdown', $('#inner'), { y: -5 })
  await until(() => $('#n').matches(':popover-open'))
  await wait(50)
  expect(isOpen($)).toBe(false)
  point('pointerup', $('#inner'), { y: -5 })
  await wait(0)
})

test('in a list where a hold selects, it selects', async () => {
  const $ =
    stage(`<ul class="card" selectable><li id="row"><input type="checkbox" aria-label="Photo">Photo ${more}</li></ul>
    ${popover}`)
  await wait(0)
  point('pointerdown', $('#row'))
  await until(() => $<HTMLInputElement>('input').checked)
  await wait(200)
  expect(isOpen($)).toBe(false)
  point('pointerup', $('#row'))
  await wait(0)
})

test('a button that is held to confirm keeps its hold', async () => {
  const $ = list(`Photo <button id="delete" confirm style="--hold: 600ms">Delete</button>${more}`)
  await wait(0)
  let pressed = 0
  $('#delete').addEventListener('click', () => pressed++)
  point('pointerdown', $('#delete'))
  await until(() => pressed)
  expect(isOpen($)).toBe(false)
  point('pointerup', $('#delete'))
  await wait(0)
})

test('a finger that lets go without sliding leaves it open', async () => {
  const $ = list()
  await wait(0)
  point('pointerdown', $('#row'), { y: -60 })
  await until(() => isOpen($))
  point('pointerup', $('#row'), { y: -60 })
  await wait(20)
  expect(isOpen($)).toBe(true)
})

test('a finger that lay still leaves it open too, though Safari closes it', async () => {
  const $ = list()
  await wait(0)
  const chosen = choices($)
  // What an iPhone does, in this order: the menu gets the pointer, the browser closes it, the finger is up.
  const letGo = () => {
    $('#m').dispatchEvent(new PointerEvent('gotpointercapture'))
    $('#m').hidePopover()
    point('pointerup', $('#row'), { y: -60 })
  }
  point('pointerdown', $('#row'), { y: -60 })
  await until(() => isOpen($))
  letGo()
  expect(isOpen($)).toBe(true)
  // The next press beside it is a press like any other.
  await wait(0)
  $('#m').hidePopover()
  point('pointerup', $('#row'), { y: -60 })
  expect(isOpen($)).toBe(false)
  expect(chosen).toEqual([])
})

test('a finger that moves first is a scroll', async () => {
  const $ = list()
  await wait(0)
  point('pointerdown', $('#row'))
  point('pointermove', $('#row'), { y: 30 })
  await wait(500)
  expect(isOpen($)).toBe(false)
})

test('Shift+F10 opens it from the keyboard, on its first item', async () => {
  const $ = list()
  await wait(0)
  $('.more').focus()
  await userEvent.keyboard('{Shift>}{F10}{/Shift}')
  // Not every system has the key, and there the browser sends nothing.
  await wait(100)
  if (!isOpen($)) rightClick($('.more'))
  await until(() => document.activeElement?.textContent === 'Open')
  await userEvent.keyboard('{Escape}')
  await until(() => document.activeElement === $('.more'))
})
