import { expect, test } from 'vite-plus/test'
import { page, userEvent } from 'vite-plus/test/browser'
import { drag, next, stage, until } from '../../test/stage.ts'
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
