import { expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { drag, point, stage, until, wait } from '../../test/stage.ts'

const row = (attributes = '', id = 'a') => `<swipe-actions id="${id}" ${attributes}>
  <button slot="leading" class="success">Read</button>
  <p>Maya Chen</p>
  <button class="more" command="--reveal" commandfor="${id}">⋯</button>
  <button slot="trailing" class="warning">Later</button>
  <button slot="trailing" class="danger">Delete</button>
</swipe-actions>`
const mount = async (attributes = '') => {
  const $ = stage(`<div style="inline-size: 360px">${row(attributes)}</div>`)
  await covered($('#a'))
  return $
}
/** The row lies over its actions. It does from the first frame on, whenever the browser draws that. */
const covered = (row: Element) =>
  until(() => Math.abs(row.querySelector('p')!.getBoundingClientRect().left - row.getBoundingClientRect().left) < 1)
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
  await wait(400)
  expect(open($('#a'))).toBe(false)
})

test('a quick flick shows the actions and presses nothing', async () => {
  const $ = await mount('full-swipe')
  let pressed = 0
  $('.danger').addEventListener('click', () => pressed++)
  point('pointerdown', $('p'), { pointerType: 'mouse' })
  const { left } = $('p').getBoundingClientRect()
  for (const x of [-30, -60]) {
    await new Promise(requestAnimationFrame)
    // The paragraph moves with the pointer, so the place on the screen is counted from where it was.
    point('pointermove', $('p'), { pointerType: 'mouse', x: x + left - $('p').getBoundingClientRect().left })
  }
  point('pointerup', $('p'), { pointerType: 'mouse' })
  await until(() => open($('#a')))
  await wait(100)
  expect(pressed).toBe(0)
})

test('a row that is caught as it comes to rest still follows the hand', async () => {
  const $ = await mount()
  point('pointerdown', $('p'), { pointerType: 'mouse' })
  $('#a').shadowRoot!.querySelector('[part="track"]')!.dispatchEvent(new Event('scrollend'))
  point('pointermove', $('p'), { pointerType: 'mouse', x: -150 })
  await wait(50)
  point('pointermove', $('p'), { pointerType: 'mouse' })
  point('pointerup', $('p'), { pointerType: 'mouse' })
  await until(() => open($('#a')), 3000)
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
  await covered($('#b'))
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
  // Less than a pixel: scrolling stops at whole ones, text widths don't.
  await until(() => Math.abs($('.danger').getBoundingClientRect().left - $('#a').getBoundingClientRect().left) < 1)
})

test('Tab reaches the actions', async () => {
  const $ = await mount()
  for (let i = 0; i < 6 && document.activeElement !== $('.danger'); i++) await userEvent.tab()
  expect(document.activeElement).toBe($('.danger'))
  await until(() => $('.danger').getBoundingClientRect().right <= $('#a').getBoundingClientRect().right + 1)
})

test('actions that come later wait under the row too', async () => {
  const $ = stage('<div style="inline-size: 360px"><swipe-actions id="a"><p>Maya Chen</p></swipe-actions></div>')
  await wait(50)
  $('#a').insertAdjacentHTML('afterbegin', '<button slot="leading" class="success">Read</button>')
  $('#a').insertAdjacentHTML('beforeend', '<button slot="trailing" class="danger">Delete</button>')
  await until(() => $('.success').checkVisibility())
  await covered($('#a'))
  await wait(50)
  await covered($('#a'))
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

test('a new width leaves the row closed and presses nothing', async () => {
  const $ = stage(`<div style="inline-size: 280px">${row('full-swipe')}</div>`)
  const pressed: Event[] = []
  $('#a').addEventListener('click', (event) => pressed.push(event))
  await wait(50)
  const track = $('#a').shadowRoot!.querySelector('[part="track"]')!
  $('div').style.inlineSize = '420px'
  await wait(200)
  expect(track.scrollLeft).toBe(420)
  // What a browser does when it loses the place.
  track.scrollTo({ left: 0, behavior: 'instant' })
  await until(() => track.scrollLeft === 420)
  expect(pressed).toHaveLength(0)
  expect($('#a').matches(':state(open)')).toBe(false)
})
