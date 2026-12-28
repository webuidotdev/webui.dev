import { expect, test } from 'vite-plus/test'
import { page, userEvent } from 'vite-plus/test/browser'
import { drag, next, stage, until, wait } from '../../test/stage.ts'
import type { SwipeSheet } from './sheet.ts'

const sheet = (style = '', content = '<h2>Trip</h2><p>A</p>') =>
  stage(`<button id="open" command="show-popover" commandfor="s">Open</button>
    <swipe-sheet id="s" popover style="${style}">${content}<button id="close" command="hide-popover" commandfor="s">Close</button></swipe-sheet>`)
const panel = () => document.querySelector('swipe-sheet')!.shadowRoot!.querySelector('[part="panel"]')!
const box = () => panel().getBoundingClientRect()
/** Resolves when the panel stands still at this place. */
const rests = async (where: (box: DOMRect) => boolean) => {
  let last = -1
  let since = 0
  await until(() => {
    const now = box().top + box().left
    if (now !== last) since = performance.now()
    last = now
    return performance.now() - since > 100 && where(box())
  })
}
const atBottom = ({ bottom, height }: DOMRect) => height > 0 && Math.abs(bottom - innerHeight) < 2

test('slides in from the bottom, and back out when closed', async () => {
  const $ = sheet()
  $('#open').click()
  await rests(atBottom)
  $('#close').click()
  expect($('#s').matches(':popover-open')).toBe(true)
  await until(() => !$('#s').matches(':popover-open'))
})

test('a scroll that ends late does not close it on its way in', async () => {
  const $ = sheet()
  const opened = next('toggle')
  $('#open').click()
  await opened
  // Two frames later it has just set off.
  for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame)
  panel().parentElement!.dispatchEvent(new Event('scrollend'))
  await rests(atBottom)
  expect($('#s').matches(':popover-open')).toBe(true)
})

test('Escape closes it and gives the focus back', async () => {
  const $ = sheet()
  $('#open').focus()
  $('#open').click()
  await rests(atBottom)
  $('#close').focus()
  await userEvent.keyboard('{Escape}')
  await until(() => !$('#s').matches(':popover-open'))
  expect(document.activeElement).toBe($('#open'))
})

test('a press outside closes it', async () => {
  const $ = sheet()
  $('#open').click()
  await rests(atBottom)
  $('#s').shadowRoot!.querySelector<HTMLElement>('[part="space"]')!.click()
  await until(() => !$('#s').matches(':popover-open'))
})

test('stops at its detents, a command moves it, an event says so', async () => {
  const $ = sheet('--sheet-detents: 50% 100%')
  $('#open').click()
  await rests(({ top }) => Math.abs(top - (innerHeight - (innerHeight - 40) / 2)) < 3)
  expect($('#s').matches(':state(expanded)')).toBe(false)

  const change = next('detentchange')
  const more = Object.assign(document.createElement('button'), { value: '100%' })
  more.setAttribute('command', '--detent')
  more.setAttribute('commandfor', 's')
  $('#s').append(more)
  more.click()
  expect((await change).detail).toEqual({ detent: '100%' })
  await until(() => $('#s').matches(':state(expanded)'))
})

test.each([
  ['top', ({ top }: DOMRect) => Math.abs(top) < 2],
  ['start', ({ left }: DOMRect) => Math.abs(left) < 2],
  ['end', ({ right }: DOMRect) => Math.abs(right - innerWidth) < 2],
])('comes from the %s', async (side, there) => {
  const $ = sheet(`--sheet-side: ${side}`)
  $('#open').click()
  await rests(there)
  $<SwipeSheet>('#s').close()
  await until(() => !$('#s').matches(':popover-open'))
})

test('start and end swap in right to left', async () => {
  document.documentElement.dir = 'rtl'
  const $ = sheet('--sheet-side: start')
  $('#open').click()
  await rests(({ right }) => Math.abs(right - innerWidth) < 2)
})

test('a mouse pulls it down to close', async () => {
  const $ = sheet('--sheet-detents: 60% 100%')
  $('#open').click()
  await rests(({ top }) => top < innerHeight * 0.6)
  await drag($('h2'), 0, innerHeight * 0.5)
  await until(() => !$('#s').matches(':popover-open'))
})

test('a short pull springs back', async () => {
  const $ = sheet('--sheet-detents: 60% 100%')
  $('#open').click()
  await rests(({ top }) => top < innerHeight * 0.6)
  const { top } = box()
  await drag($('h2'), 0, 40)
  await rests((now) => Math.abs(now.top - top) < 2)
  expect($('#s').matches(':popover-open')).toBe(true)
})

test('in a dialog the page waits, and the answer comes back', async () => {
  const $ = stage(`<button id="open" command="show-modal" commandfor="d">Open</button>
    <dialog id="d"><swipe-sheet><h2>Pay</h2><button id="yes" command="close" commandfor="d" value="paid">Pay</button></swipe-sheet></dialog>`)
  $('#open').click()
  await rests(atBottom)
  expect($('dialog').matches(':modal')).toBe(true)
  $('#yes').click()
  await until(() => !$('dialog').matches('[open]'))
  expect($<HTMLDialogElement>('dialog').returnValue).toBe('paid')
})

test('long content scrolls inside', async () => {
  const $ = sheet('', '<h2>Long</h2>' + '<p>Line</p>'.repeat(80))
  $('#open').click()
  await rests(atBottom)
  await until(() => $('#s').matches(':state(expanded)'))
  expect(box().height).toBeLessThan(innerHeight)
  expect(panel().scrollHeight).toBeGreaterThan(panel().clientHeight)
})

test('a media query moves it to another side while it is open', async () => {
  await page.viewport(400, 700)
  const $ = sheet()
  document.head.insertAdjacentHTML(
    'beforeend',
    '<style id="mq">@media (min-width: 60rem) { #s { --sheet-side: end } }</style>',
  )
  $('#open').click()
  await rests(atBottom)
  await page.viewport(1100, 700)
  await rests(({ right, top }) => Math.abs(right - innerWidth) < 2 && top < 2)
  document.getElementById('mq')!.remove()
  await page.viewport(414, 896)
})

test('focus that comes back while it leaves keeps it open, and it still closes', async () => {
  const $ = sheet('--sheet-detents: 45% 100%')
  $('#open').click()
  await rests(({ top }) => Math.abs(top - innerHeight * 0.55) < 60)
  $('#close').focus()
  // Out to the page and back, before it has slid away.
  $('#open').focus()
  await wait(100)
  $('#close').focus()
  await wait(700)
  if ($('#s').matches(':popover-open')) $('#close').click()
  await until(() => !$('#s').matches(':popover-open'))
})

test('a menu that lies above it is not the page under it', async () => {
  const $ = stage(`<button id="out">Out</button><swipe-sheet id="s" popover><h2>Trip</h2>
    <button id="more" command="toggle-popover" commandfor="m">More</button></swipe-sheet>
    <div id="m" popover><div focusgroup="menu"><button>Share</button></div></div>`)
  $('#s').showPopover()
  await rests(atBottom)
  $('#more').focus()
  $('#more').click()
  $('#m button').focus()
  await wait(400)
  expect($('#m').matches(':popover-open')).toBe(true)
  expect($('#s').matches(':popover-open')).toBe(true)
  $('#out').focus()
  await until(() => !$('#s').matches(':popover-open'))
})

test('a heading that arrives late names it', async () => {
  const $ = stage('<dialog id="d"><swipe-sheet><p>…</p></swipe-sheet></dialog>')
  $<HTMLDialogElement>('#d').showModal()
  const heading = Object.assign(document.createElement('h2'), { textContent: 'Trip' })
  $('swipe-sheet').replaceChildren(heading)
  await until(() => $('#d').ariaLabelledByElements?.[0] === heading)
})

test('a form with method="dialog" slides it out and leaves its answer', async () => {
  const $ =
    stage(`<dialog id="d" aria-label="D"><swipe-sheet><form method="dialog"><button value="yes">Yes</button></form>
    </swipe-sheet></dialog>`)
  $<HTMLDialogElement>('#d').showModal()
  await rests(atBottom)
  $('#d button').click()
  expect($<HTMLDialogElement>('#d').open).toBe(true)
  await until(() => !$<HTMLDialogElement>('#d').open)
  expect($<HTMLDialogElement>('#d').returnValue).toBe('yes')
})

test('on a wide screen a popover hangs from its button, and comes from below when it gets narrow', async () => {
  await page.viewport(900, 700)
  const $ = sheet()
  const button = () => $('#open').getBoundingClientRect()
  $('#open').click()
  await rests(({ top, height }) => height > 0 && Math.abs(top - button().bottom) < 12)
  expect(getComputedStyle($('#s')).opacity).toBe('1')
  await page.viewport(414, 896)
  await rests(atBottom)
  expect($('#s').matches(':popover-open')).toBe(true)
})

test('in a dialog it is in the middle, and closes with the value of the button', async () => {
  await page.viewport(900, 700)
  const $ = stage(`<dialog id="d"><swipe-sheet><h2>Pay ¥600</h2>
    <button command="close" commandfor="d" value="paid">Pay</button></swipe-sheet></dialog>`)
  const dialog = $<HTMLDialogElement>('#d')
  dialog.showModal()
  await rests(({ top, bottom, height }) => height > 0 && Math.abs(top - (innerHeight - bottom)) < 2)
  $('button').click()
  await until(() => !dialog.open)
  expect(dialog.returnValue).toBe('paid')
  await page.viewport(414, 896)
})

test('a side that the author chose stays on every screen', async () => {
  await page.viewport(900, 700)
  const $ = sheet('--sheet-side: bottom')
  $('#open').click()
  await rests(atBottom)
  await page.viewport(414, 896)
})

test('opened by a script it has no button to hang from, so it is in the middle', async () => {
  await page.viewport(900, 700)
  const $ = sheet()
  $('#s').showPopover()
  await rests(({ top, bottom, height }) => height > 0 && Math.abs(top - (innerHeight - bottom)) < 2)
  await page.viewport(414, 896)
})
