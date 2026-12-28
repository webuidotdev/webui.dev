import { expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { point, stage, until, wait } from '../../test/stage.ts'

const area = () =>
  stage(`<div id="area" hold-menu="m" tabindex="0" style="block-size: 200px">Photo</div>
    <div id="m" popover><div focusgroup="menu nomemory"><button>Open</button></div></div>`)

test('a right click opens the menu at the pointer', async () => {
  const $ = area()
  await userEvent.click($('#area'), { button: 'right', position: { x: 60, y: 80 } })
  await until(() => $('#m').matches(':popover-open'))
  const box = $('#area').getBoundingClientRect()
  const menu = $('#m').getBoundingClientRect()
  expect(Math.abs(menu.left - box.left - 60)).toBeLessThan(12)
  expect(Math.abs(menu.top - box.top - 80)).toBeLessThan(12)
})

test('leaves nothing behind when it closes', async () => {
  const $ = area()
  await userEvent.click($('#area'), { button: 'right' })
  await until(() => $('#m').matches(':popover-open'))
  expect(document.body.childElementCount).toBe(3)
  $('#m').hidePopover()
  await until(() => document.body.childElementCount === 2)
})

test('in a sheet it opens above the sheet, which stays open', async () => {
  const $ = stage(`<swipe-sheet id="s" popover><div id="area" hold-menu="m">Photo</div></swipe-sheet>
    <div id="m" popover><div focusgroup="menu nomemory"><button>Open</button></div></div>`)
  await wait(0)
  $('#s').showPopover()
  $('#area').dispatchEvent(new PointerEvent('contextmenu', { bubbles: true, cancelable: true }))
  await until(() => $('#m').matches(':popover-open'))
  expect($('#s').matches(':popover-open')).toBe(true)
})

test('a finger holds, slides to an item and lets go on it', async () => {
  const $ = area()
  await wait(0)
  const chosen: string[] = []
  $('#m').addEventListener('click', ({ target }) => chosen.push((target as Element).textContent))
  point('pointerdown', $('#area'))
  await until(() => $('#m').matches(':popover-open'))
  point('pointermove', $('#m button'))
  expect(document.activeElement).toBe($('#m button'))
  point('pointerup', $('#m button'))
  expect(chosen).toEqual(['Open'])
  await until(() => !$('#m').matches(':popover-open'))
})

test('a mouse does the same with its main button, and selects no text on the way', async () => {
  const $ = area()
  await wait(0)
  const chosen: string[] = []
  const selects = () =>
    $('#area').firstChild!.dispatchEvent(new Event('selectstart', { bubbles: true, cancelable: true }))
  // What a real press leaves behind.
  getSelection()!.collapse($('#area').firstChild, 2)
  $('#m').addEventListener('click', ({ target }) => chosen.push((target as Element).textContent))
  point('pointerdown', $('#area'), { pointerType: 'mouse' })
  expect(selects()).toBe(true)
  await until(() => $('#m').matches(':popover-open'))
  expect(getSelection()!.rangeCount).toBe(0)
  expect(selects()).toBe(false)
  point('pointermove', $('#m button'), { pointerType: 'mouse' })
  point('pointerup', $('#m button'), { pointerType: 'mouse' })
  expect(chosen).toEqual(['Open'])
  expect(selects()).toBe(true)
})

test('a mouse that holds a swipe row and slides to an item leaves the row where it is', async () => {
  const $ = stage(`<ul class="list" style="inline-size: 360px"><li id="row" hold-menu="m"><swipe-actions>
      <span class="grow">Maya Chen</span><button slot="trailing">Delete</button></swipe-actions></li></ul>
    <div id="m" popover><div focusgroup="menu nomemory"><button>Open</button></div></div>`)
  await wait(50)
  const chosen: string[] = []
  $('#m').addEventListener('click', ({ target }) => chosen.push((target as Element).textContent))
  point('pointerdown', $('.grow'), { pointerType: 'mouse' })
  const { width } = $('swipe-actions').getBoundingClientRect()
  await until(() => $('#m').matches(':popover-open'))
  expect($('swipe-actions').getBoundingClientRect().width).toBe(width)
  for (const x of [-60, -30, 0]) point('pointermove', $('#m button'), { pointerType: 'mouse', x })
  point('pointerup', $('#m button'), { pointerType: 'mouse' })
  expect(chosen).toEqual(['Open'])
  await wait(300)
  expect($('swipe-actions').matches(':state(open)')).toBe(false)
})

test('a button with its own menu in the row answers once', async () => {
  const $ =
    stage(`<div hold-menu="m" style="block-size: 200px">Photo <button id="more" commandfor="m" command="toggle-popover">⋯</button></div>
    <div id="m" popover><div focusgroup="menu nomemory"><button>Open</button></div></div>`)
  await wait(0)
  const chosen: string[] = []
  $('#m').addEventListener('click', ({ target }) => chosen.push((target as Element).textContent))
  for (const pointerType of ['touch', 'mouse']) {
    point('pointerdown', $('#more'), { pointerType })
    await until(() => $('#m').matches(':popover-open'))
    await wait(500)
    point('pointerup', $('#m button'), { pointerType })
    await until(() => !$('#m').checkVisibility())
    // The click that ended the gesture is swallowed until the next task.
    await wait(0)
  }
  expect(chosen).toEqual(['Open', 'Open'])
})

test('a finger that lets go without sliding leaves it open', async () => {
  const $ = area()
  await wait(0)
  point('pointerdown', $('#area'), { y: -60 })
  await until(() => $('#m').matches(':popover-open'))
  point('pointerup', $('#area'), { y: -60 })
  await wait(20)
  expect($('#m').matches(':popover-open')).toBe(true)
})

test('a finger that moves first is a scroll', async () => {
  const $ = area()
  await wait(0)
  point('pointerdown', $('#area'))
  point('pointermove', $('#area'), { y: 30 })
  await wait(500)
  expect($('#m').matches(':popover-open')).toBe(false)
})

test('Shift+F10 opens it from the keyboard, on its first item', async () => {
  const $ = area()
  $('#area').focus()
  await userEvent.keyboard('{Shift>}{F10}{/Shift}')
  // Not every system has the key, and there the browser sends nothing.
  await wait(100)
  if (!$('#m').matches(':popover-open')) $('#area').dispatchEvent(new PointerEvent('contextmenu', { bubbles: true }))
  await until(() => document.activeElement?.textContent === 'Open')
  await userEvent.keyboard('{Escape}')
  await until(() => document.activeElement === $('#area'))
})
