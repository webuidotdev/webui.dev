import { expect, test } from 'vite-plus/test'
import { drag, stage, until, wait } from '../../test/stage.ts'

const row = (attributes = '', id = 'a') => `<swipe-actions id="${id}" ${attributes}>
  <button slot="leading" class="success">Read</button>
  <p>Maya Chen</p>
  <button class="more" command="--reveal" commandfor="${id}">⋯</button>
  <button slot="trailing" class="warning">Later</button>
  <button slot="trailing" class="danger">Delete</button>
</swipe-actions>`
const mount = async (attributes = '') => {
  const $ = stage(`<div style="inline-size: 360px">${row(attributes)}</div>`)
  await wait(50)
  return $
}
const open = (element: Element) => element.matches(':state(open)')

test('at rest the row covers its actions', async () => {
  const $ = await mount()
  expect($('p').getBoundingClientRect().left).toBeCloseTo($('#a').getBoundingClientRect().left, 0)
})

test('a drag reveals the actions, another hides them', async () => {
  const $ = await mount()
  await drag($('p'), -150, 0)
  await until(() => open($('#a')))
  const last = $('.danger').getBoundingClientRect()
  expect(last.right).toBeCloseTo($('#a').getBoundingClientRect().right, 0)
  await wait(100)
  await drag($('p'), 200, 0)
  await until(() => !open($('#a')))
})

test('a command reveals them for people who can not swipe', async () => {
  const $ = await mount()
  $('.more').click()
  await until(() => open($('#a')))
  $('.more').click()
  await until(() => !open($('#a')))
})

test('a full swipe presses the outermost action once', async () => {
  const $ = await mount('full-swipe')
  let pressed = 0
  $('.danger').addEventListener('click', () => pressed++)
  await drag($('p'), -300, 0)
  await until(() => pressed)
  await wait(400)
  expect(pressed).toBe(1)
  await until(() => !open($('#a')))
})

test('without full-swipe a long drag only reveals', async () => {
  const $ = await mount()
  let pressed = 0
  $('.danger').addEventListener('click', () => pressed++)
  await drag($('p'), -350, 0)
  await until(() => open($('#a')))
  expect(pressed).toBe(0)
})

test('one row is open at a time', async () => {
  const $ = stage(`<div style="inline-size: 360px">${row()}${row('', 'b')}</div>`)
  await wait(50)
  $('#a .more').click()
  await until(() => open($('#a')))
  $('#b .more').click()
  await until(() => open($('#b')) && !open($('#a')))
})

test('leading and trailing swap in right to left', async () => {
  document.documentElement.dir = 'rtl'
  const $ = await mount()
  await drag($('p'), 150, 0)
  await until(() => open($('#a')))
  expect($('.danger').getBoundingClientRect().left).toBeCloseTo($('#a').getBoundingClientRect().left, 0)
})

test('Tab reaches the actions', async () => {
  const $ = await mount()
  $('.danger').focus()
  await until(() => $('.danger').getBoundingClientRect().right <= $('#a').getBoundingClientRect().right + 1)
})

test('rows are closed after a hidden part of the page shows them again', async () => {
  const $ = stage(
    '<div id="tab"><swipe-actions>Row<button slot="leading">Pin</button><button slot="trailing">Delete</button></swipe-actions></div>',
  )
  await wait(50)
  const row = () => $('swipe-actions').shadowRoot!.querySelector('[part="content"]')!.getBoundingClientRect().left
  const at = row()
  $('#tab').style.display = 'none'
  await wait(50)
  $('#tab').style.display = ''
  await wait(50)
  expect(row()).toBeCloseTo(at, 0)
})
