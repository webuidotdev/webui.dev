import { afterEach, expect, test } from 'vite-plus/test'
import { page, userEvent } from 'vite-plus/test/browser'
import { drag, hit, next, point, stage, until, wait } from '../../test/stage.ts'

afterEach(() => page.viewport(414, 896))

const popover = (style = '', content = '<h2>Trip</h2><p>A</p>') =>
  stage(`<a href="#x">Page</a><button id="open" command="show-popover" commandfor="d">Open</button>
    <div id="d" popover class="drawer" style="${style}">${content}<button id="close" command="hide-popover" commandfor="d">Close</button></div>`)
const dialog = (attributes = '', content = '<h2>Pay</h2>') =>
  stage(`<button id="open" command="show-modal" commandfor="d">Open</button>
    <dialog id="d" class="drawer" ${attributes}>${content}<button id="yes" command="close" commandfor="d" value="paid">Pay</button></dialog>`)

const drawer = () => document.querySelector<HTMLElement>('.drawer')!
const isOpen = () => drawer().matches('[open], :popover-open')
const closed = () => until(() => !isOpen())
/** Where the panel is. It is painted by `::after`, so it has no box of its own. */
const top = () =>
  drawer().getBoundingClientRect().top +
  Number.parseFloat(getComputedStyle(drawer(), '::before').blockSize) -
  drawer().scrollTop
const height = () => innerHeight - top()
/** Resolves when it stands still at this place. */
const rests = async (there: () => boolean = () => height() > 40) => {
  let last = Number.NaN
  let since = 0
  await until(() => {
    const now = top() + drawer().getBoundingClientRect().left + drawer().scrollLeft
    if (now !== last) since = performance.now()
    last = now
    return performance.now() - since > 120 && there()
  })
}
const pressAt = (x: number, y: number) => userEvent.click(document.documentElement, { position: { x, y }, force: true })

test('slides in from below as high as what is in it, and out again', async () => {
  const $ = popover()
  $('#open').click()
  await rests()
  const last = $('#close').getBoundingClientRect()
  expect(Math.abs(innerHeight - last.bottom - 24)).toBeLessThan(2)
  $('#close').click()
  await closed()
})

test('a scroll that ends late does not close it on its way in', async () => {
  const $ = popover()
  const opened = next('toggle')
  $('#open').click()
  await opened
  drawer().dispatchEvent(new Event('scrollend'))
  await rests()
  expect(isOpen()).toBe(true)
})

test('Escape closes it and gives the focus back', async () => {
  const $ = popover()
  $('#open').focus()
  $('#open').click()
  await rests()
  $('#close').focus()
  await userEvent.keyboard('{Escape}')
  await closed()
  expect(document.activeElement).toBe($('#open'))
})

test('the page beside a popover is alive, and a press there closes it', async () => {
  const $ = popover()
  $('#open').click()
  await rests()
  expect(hit($('a'))).toBe($('a'))
  await pressAt(200, top() - 200)
  await closed()
})

test('a press beside a dialog closes it only when the author said so', async () => {
  const $ = dialog('closedby="any"')
  $('#open').click()
  await rests()
  await pressAt(200, top() - 30)
  await closed()
  $('#open').click()
  await rests()
  await pressAt(200, 20)
  await closed()

  drawer().removeAttribute('closedby')
  $('#open').click()
  await rests()
  await pressAt(200, top() - 30)
  await pressAt(200, 20)
  await wait(100)
  expect(isOpen()).toBe(true)
})

test('stops where --drawer-stop says, and a command or a press on its edge goes on', async () => {
  const $ = popover('--drawer-stop: 9rem calc(10rem + 5rem)', '<h2>Trip</h2><p style="block-size: 20rem">A</p>')
  $('#open').click()
  await rests(() => Math.abs(height() - 144) < 2)
  const more = Object.assign(document.createElement('button'), { textContent: 'More' })
  more.setAttribute('command', '--next-stop')
  more.setAttribute('commandfor', 'd')
  $('h2').append(more)
  more.click()
  await rests(() => Math.abs(height() - 240) < 2)
  await pressAt(200, top() + 12)
  await rests(() => height() > 400)
  more.click()
  await rests(() => Math.abs(height() - 144) < 2)
})

test.each([
  ['start', 'ltr'],
  ['end', 'rtl'],
  ['end', 'ltr'],
  ['start', 'rtl'],
])('%s comes from its side in %s, and a mouse throws it back there', async (side, dir) => {
  document.documentElement.dir = dir
  const $ = stage(`<button command="show-modal" commandfor="d">Open</button>
    <dialog id="d" class="drawer ${side}" closedby="any"><h2>Menu</h2><p>A</p></dialog>`)
  const left = (side === 'start') === (dir === 'ltr')
  $('button').click()
  const box = () => $('h2').getBoundingClientRect()
  await rests(() => Math.abs((left ? box().left : innerWidth - box().right) - 24) < 2)
  await drag($('h2'), left ? -250 : 250, 0)
  await closed()

  $('button').click()
  await rests(() => Math.abs((left ? box().left : innerWidth - box().right) - 24) < 2)
  await pressAt(left ? 200 : innerWidth - 200, 300)
  await wait(100)
  expect(isOpen()).toBe(true)
  await pressAt(left ? innerWidth - 10 : 10, 300)
  await closed()
})

test('a mouse pulls it down to close, and a short pull springs back', async () => {
  const $ = popover('', '<h2>Trip</h2><p style="block-size: 12rem">A</p>')
  $('#open').click()
  await rests()
  const before = top()
  await drag($('h2'), 0, 40)
  await rests(() => Math.abs(top() - before) < 2)
  expect(isOpen()).toBe(true)
  await drag($('h2'), 0, height() * 0.8)
  await closed()
})

/** The panel is as much longer as it is pulled up, and the browser does not move it by itself. */
const noGap = () => {
  expect(Number.parseFloat(drawer().style.getPropertyValue('--pull'))).toBeGreaterThan(5)
  expect(getComputedStyle(drawer()).overscrollBehaviorY).toBe('none')
  // What is painted below its first 3rem is a shadow, and it goes far past the edge of the screen.
  const [, color, down, wide] = /(\S+\(.+?\)) 0px (\S+)px 0px (\S+)px/.exec(
    getComputedStyle(drawer(), '::after').boxShadow,
  )!
  expect(color).not.toMatch(/, 0\)|\/ 0\)/)
  expect(Number(down) - Number(wide)).toBeLessThan(48)
  expect(Number(wide)).toBeGreaterThanOrEqual(innerHeight)
}

test('a mouse pulls it up a little, without a gap under it', async () => {
  const $ = popover()
  $('#open').click()
  await rests()
  const before = top()
  await drag($('h2'), 0, -200, { drop: false })
  expect(top()).toBeLessThan(before - 30)
  expect(top()).toBeGreaterThan(before - 64)
  noGap()
  point('pointerup', $('h2'), { pointerType: 'mouse' })
  await rests(() => Math.abs(top() - before) < 1)
  await until(() => !drawer().style.scrollSnapType)
  expect(drawer().style.getPropertyValue('--pull')).toBe('')
  expect(isOpen()).toBe(true)
})

test('a trackpad pulls it up the same way, and it comes back by itself', async () => {
  const $ = popover()
  $('#open').click()
  await rests()
  const before = top()
  let highest = before
  for (let i = 0; i < 30; i++) {
    $('h2').dispatchEvent(new WheelEvent('wheel', { deltaY: 30, bubbles: true }))
    await new Promise(requestAnimationFrame)
    highest = Math.min(highest, top())
  }
  expect(highest).toBeLessThan(before - 15)
  expect(highest).toBeGreaterThan(before - 100)
  noGap()
  await rests(() => Math.abs(top() - before) < 1)
  await until(() => !drawer().style.scrollSnapType)
  expect(isOpen()).toBe(true)
})

test('what scrolls inside has the wheel first', async () => {
  const $ = popover(
    '',
    '<div id="long" style="block-size: 90px; overflow: auto"><p style="block-size: 900px">A</p></div>',
  )
  $('#open').click()
  await rests()
  $('#long p').dispatchEvent(new WheelEvent('wheel', { deltaY: 200, bubbles: true }))
  await wait(60)
  expect(drawer().style.getPropertyValue('--pull')).toBe('')
})

test('in a dialog the page waits, and the answer comes back', async () => {
  const $ = dialog()
  $('#open').click()
  await rests()
  expect(drawer().matches(':modal')).toBe(true)
  $('#yes').click()
  await closed()
  expect($<HTMLDialogElement>('dialog').returnValue).toBe('paid')
})

test('the page that waits gets darker as it comes in, from below and from both sides', async () => {
  const dark = () => Number(getComputedStyle(drawer(), '::backdrop').opacity)
  for (const side of ['', 'start', 'end']) {
    const $ = dialog()
    if (side) drawer().classList.add(side)
    $('#open').click()
    await rests()
    expect(dark()).toBeGreaterThan(0.95)
    // Halfway out.
    drawer().style.scrollSnapType = 'none'
    if (side) drawer().scrollLeft = (drawer().scrollWidth - drawer().clientWidth) / 2
    else drawer().scrollTop /= 2
    await until(() => dark() > 0.3 && dark() < 0.7)
  }
})

test('closedby="none" can not be pulled away', async () => {
  const $ = dialog('closedby="none"')
  $('#open').click()
  await rests()
  const before = top()
  await drag($('h2'), 0, 200)
  await rests(() => Math.abs(top() - before) < 2)
  expect(isOpen()).toBe(true)
})

test('it comes back when the app keeps it open', async () => {
  const $ = dialog()
  $('#open').click()
  await rests()
  const before = top()
  drawer().addEventListener('cancel', (event) => event.preventDefault())
  await drag($('h2'), 0, 200)
  await wait(200)
  await rests(() => Math.abs(top() - before) < 2)
  expect(isOpen()).toBe(true)
})

test('long content scrolls inside, below a glimpse of the page', async () => {
  const $ = popover('', '<h2>Long</h2>' + '<p>Line</p>'.repeat(80))
  $('#open').click()
  await rests(() => Math.abs(top() - 40) < 2)
  drawer().scrollTop = drawer().scrollHeight
  await rests(() => $('#close').getBoundingClientRect().bottom < innerHeight)
  expect(isOpen()).toBe(true)
})

test('on a wide screen it is a dialog in the middle, and becomes a drawer when there is less room', async () => {
  await page.viewport(1000, 700)
  const $ = dialog()
  $('#open').click()
  await wait(400)
  const { left, right, bottom } = drawer().getBoundingClientRect()
  expect(Math.abs(left - (innerWidth - right))).toBeLessThan(2)
  expect(bottom).toBeLessThan(innerHeight - 100)
  expect(getComputedStyle(drawer(), '::backdrop').opacity).toBe('1')
  await page.viewport(400, 700)
  await rests()
  expect(isOpen()).toBe(true)
  expect(Math.abs($('#yes').getBoundingClientRect().bottom - innerHeight + 24)).toBeLessThan(2)
})

test('a menu opens above it, and both stay', async () => {
  const $ = stage(`<div id="d" popover class="drawer"><h2>Trip</h2>
    <button id="more" command="toggle-popover" commandfor="m">More</button>
    <div id="m" popover focusgroup="menu"><button>Share</button></div></div>`)
  drawer().showPopover()
  await rests()
  const before = top()
  $('#more').click()
  await until(() => $('#m').matches(':popover-open'))
  await wait(200)
  expect(isOpen()).toBe(true)
  expect(top()).toBe(before)
  expect(hit($('#m button'))).toBe($('#m button'))
})

test('a popover is a dialog for a screen reader, with its heading as the name', () => {
  popover()
  drawer().showPopover()
  expect(drawer().role).toBe('dialog')
  expect(drawer().ariaLabelledByElements).toEqual([document.querySelector('h2')])
})
