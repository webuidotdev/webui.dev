import { expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { drag, next, stage, wait } from '../../test/stage.ts'

const list = async () => {
  const $ = stage(
    `<ol class="list" drag-sort>${['A', 'B', 'C', 'D'].map((name) => `<li id="${name}"><button part="handle">${name}</button><input aria-label="${name}"></li>`).join('')}</ol>`,
  )
  // A made-up pointer can't be captured.
  document.querySelectorAll<HTMLElement>('[part="handle"]').forEach((handle) => (handle.setPointerCapture = () => {}))
  // Attributes wake up in a microtask, like every change of the page.
  await wait(0)
  return $
}
const order = () => [...document.querySelectorAll('li')].map(({ id }) => id).join('')

test('arrow keys on the handle move a row and keep the focus', async () => {
  const $ = await list()
  $('#B button').focus()
  const moved = next('reorder')
  await userEvent.keyboard('{ArrowDown}')
  expect(order()).toBe('ACBD')
  expect((await moved).detail).toEqual({ item: $('#B'), from: 1, to: 2 })
  expect(document.activeElement).toBe($('#B button'))
  await userEvent.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}')
  expect(order()).toBe('BACD')
})

test('a button moves a row without dragging', async () => {
  const $ = await list()
  $('#B').insertAdjacentHTML('beforeend', '<button class="down" command="--move-down" commandfor="B">Down</button>')
  $('#B').insertAdjacentHTML('beforeend', '<button class="up" command="--move-up" commandfor="B">Up</button>')
  $('.down').click()
  expect(order()).toBe('ACBD')
  expect(document.activeElement).toBe($('.down'))
  $('.up').click()
  $('.up').click()
  $('.up').click()
  expect(order()).toBe('BACD')
})

test('a drag moves a row to where it is dropped', async () => {
  const $ = await list()
  const { height } = $('#A').getBoundingClientRect()
  await drag($('#A button'), 0, height * 2)
  expect(order()).toBe('BCAD')
  expect($('ol').hasAttribute('sorting')).toBe(false)
})

test('Escape puts it back', async () => {
  const $ = await list()
  await drag($('#A button'), 0, 150, { drop: false })
  await userEvent.keyboard('{Escape}')
  expect(order()).toBe('ABCD')
  expect($('#A').style.translate).toBe('')
})

test('what is typed in a row stays there', async () => {
  const $ = await list()
  $<HTMLInputElement>('#A input').value = 'typed'
  $('#A button').focus()
  await userEvent.keyboard('{ArrowDown}')
  expect($<HTMLInputElement>('#A input').value).toBe('typed')
})

test('works in a row, also right to left', async () => {
  document.documentElement.dir = 'rtl'
  const $ = stage(
    '<div drag-sort class="row"><span id="x"><button part="handle">X</button></span><span id="y"><button part="handle">Y</button></span></div>',
  )
  $('#x button').focus()
  await userEvent.keyboard('{ArrowLeft}')
  expect($('.row').lastElementChild).toBe($('#x'))
})
