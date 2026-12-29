import { expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { drag, next, stage, until, wait } from '../../test/stage.ts'

const panes = async (hr = '', style = 'inline-size: 200px') => {
  const $ = stage(
    `<div class="panes" style="inline-size: 601px; block-size: 301px"><nav style="${style}; min-inline-size: 100px; max-inline-size: 400px">List</nav><hr tabindex="0" aria-label="Width" ${hr}><main>Letter</main></div>`,
  )
  // A made-up pointer can't be captured.
  $('hr').setPointerCapture = () => {}
  await wait(0)
  return $
}
const width = () => Math.round(document.querySelector('nav')!.getBoundingClientRect().width)

test('arrows move the border, Home and End go as far as CSS lets them', async () => {
  const $ = await panes()
  $('hr').focus()
  const changed = next('change')
  await userEvent.keyboard('{ArrowRight}')
  expect((await changed).target).toBe($('hr'))
  expect(width()).toBe(216)
  await userEvent.keyboard('{ArrowLeft}{ArrowLeft}')
  expect(width()).toBe(184)
  await userEvent.keyboard('{Home}')
  expect(width()).toBe(100)
  await userEvent.keyboard('{End}')
  expect(width()).toBe(400)
  // One step back from the end moves at once, nothing is remembered beyond it.
  await userEvent.keyboard('{ArrowLeft}')
  expect(width()).toBe(384)
})

test('a screen reader hears which part it is and how much of the width it takes', async () => {
  const $ = await panes()
  await until(() => $('hr').ariaValueNow === '33')
  expect($('hr').ariaOrientation).toBe('vertical')
  expect($('hr').ariaControlsElements).toEqual([$('nav')])
  $('hr').focus()
  await userEvent.keyboard('{End}')
  expect($('hr').ariaValueNow).toBe('67')
})

test('Enter puts the part away and brings it back as it was', async () => {
  const $ = await panes()
  $('hr').focus()
  await userEvent.keyboard('{Enter}')
  expect($('nav').hidden).toBe(true)
  expect($('hr').ariaValueNow).toBe('0')
  await userEvent.keyboard('{ArrowLeft}')
  expect($('nav').hidden).toBe(true)
  await userEvent.keyboard('{Enter}')
  expect(width()).toBe(200)
})

test('a drag moves it, and Escape takes the drag back', async () => {
  const $ = await panes()
  await drag($('hr'), 60, 0)
  expect(width()).toBe(260)
  await drag($('hr'), 60, 0, { drop: false })
  expect(width()).toBe(320)
  await userEvent.keyboard('{Escape}')
  expect(width()).toBe(260)
})

test('pushed far beyond its smallest size the part goes away', async () => {
  const $ = await panes()
  await drag($('hr'), -120, 0)
  expect(width()).toBe(100)
  await drag($('hr'), -90, 0)
  expect($('nav').hidden).toBe(true)
  $('hr').focus()
  await userEvent.keyboard('{Enter}')
  expect(width()).toBe(100)
})

test('one part under the other', async () => {
  const $ = await panes('aria-orientation="horizontal"', 'block-size: 100px')
  $('hr').focus()
  await userEvent.keyboard('{ArrowDown}{ArrowRight}')
  expect($('nav').getBoundingClientRect().height).toBe(116)
})

test('right to left', async () => {
  document.documentElement.dir = 'rtl'
  const $ = await panes()
  $('hr').focus()
  await userEvent.keyboard('{ArrowLeft}')
  expect(width()).toBe(216)
  await drag($('hr'), -44, 0)
  expect(width()).toBe(260)
})
