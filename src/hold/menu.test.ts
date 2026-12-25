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
  $('#m').hidePopover()
  await until(() => !$('#area').firstElementChild)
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
