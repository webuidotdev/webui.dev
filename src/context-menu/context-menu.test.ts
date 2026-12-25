import { expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { stage, until } from '../../test/stage.ts'

const area = () =>
  stage(`<div id="area" contextmenu="m" tabindex="0" style="block-size: 200px">Photo</div>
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

test('a long press opens it, a scroll does not', async () => {
  const $ = area()
  const touch = (type: string, clientY = 60) =>
    $('#area').dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'touch', clientX: 50, clientY }))
  touch('pointerdown')
  touch('pointermove', 90)
  await new Promise((done) => setTimeout(done, 500))
  touch('pointerup')
  expect($('#m').matches(':popover-open')).toBe(false)

  touch('pointerdown')
  await new Promise((done) => setTimeout(done, 500))
  touch('pointerup')
  await until(() => $('#m').matches(':popover-open'))
})
