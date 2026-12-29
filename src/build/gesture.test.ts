import { expect, test } from 'vite-plus/test'
import { drag as pull, point, stage, until, wait } from '../../test/stage.ts'
import { drag, glide } from './gesture.ts'

const reel = () => {
  const $ = stage(
    `<div class="reel" style="--min: 200px; inline-size: 300px">${'<a class="card" href="#x">A</a>'.repeat(6)}</div>`,
  )
  drag($('.reel'), () =>
    [...$('.reel').children].map((child) => (child as HTMLElement).offsetLeft - $('.reel').offsetLeft),
  )
  return $
}

test('a mouse drag rests on the nearest stop', async () => {
  const $ = reel()
  const { left } = $('a').getBoundingClientRect()
  await pull($('.reel'), -230, 0)
  await until(() => !$('.reel').style.scrollSnapType)
  expect($('a:nth-child(2)').getBoundingClientRect().left).toBeCloseTo(left, 0)
})

test('a hand that holds still before it lets go does not throw', async () => {
  const $ = reel()
  const { left } = $('a').getBoundingClientRect()
  for (const x of [0, -30, -80]) {
    point(x ? 'pointermove' : 'pointerdown', $('.reel'), { x, pointerType: 'mouse' })
    await new Promise(requestAnimationFrame)
  }
  await wait(120)
  point('pointerup', $('.reel'), { x: -80, pointerType: 'mouse' })
  await until(() => !$('.reel').style.scrollSnapType)
  expect($('a').getBoundingClientRect().left).toBeCloseTo(left, 0)
})

test('the click that ends a drag is not a press, one from a key or a script is', async () => {
  const $ = reel()
  let clicks = 0
  $('a').addEventListener('click', (event) => (event.preventDefault(), clicks++))
  // A pointer counts its clicks, a key and a script don't.
  const release = () => $('a').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))
  await pull($('a'), -100, 0)
  $('a').click()
  expect(clicks).toBe(1)
  release()
  expect(clicks).toBe(1)
  await wait(20)
  release()
  expect(clicks).toBe(2)
})

test('a pen drags as a mouse does, until the browser scrolls with it', async () => {
  const $ = reel()
  const { left } = $('a').getBoundingClientRect()
  await pull($('.reel'), -230, 0, { pointerType: 'pen' })
  await until(() => !$('.reel').style.scrollSnapType)
  expect($('a:nth-child(2)').getBoundingClientRect().left).toBeCloseTo(left, 0)

  await pull($('.reel'), -60, 0, { pointerType: 'pen', drop: false })
  expect($('.reel').style.scrollSnapType).toBe('none')
  point('pointercancel', $('.reel'), { pointerType: 'pen' })
  expect($('.reel').style.scrollSnapType).toBe('')
  expect($('.reel').style.cursor).toBe('')
})

test('it stays in the hand when the browser scrolls it as well', async () => {
  const $ = reel()
  await pull($('.reel'), -60, 0, { drop: false })
  expect($('.reel').scrollLeft).toBeCloseTo(60, 0)
  $('.reel').scrollLeft = 0
  await until(() => $('.reel').scrollLeft > 0)
  expect($('.reel').scrollLeft).toBeCloseTo(60, 0)
  point('pointerup', $('.reel'), { pointerType: 'mouse' })
})

test('a hand cursor means there is no text to select', async () => {
  const $ = reel()
  const selects = () => $('a').dispatchEvent(new Event('selectstart', { bubbles: true, cancelable: true }))
  point('pointerdown', $('a'), { pointerType: 'mouse' })
  expect(selects()).toBe(true)
  point('pointerup', $('a'), { pointerType: 'mouse' })
  $('a').style.cursor = 'grab'
  point('pointerdown', $('a'), { pointerType: 'mouse' })
  expect($('.reel').style.cursor).toBe('grabbing')
  expect(selects()).toBe(false)
  point('pointerup', $('a'), { pointerType: 'mouse' })
  expect(selects()).toBe(true)
})

test('a glide arrives, whatever scrolls the page on its way', async () => {
  const $ = reel()
  const stop = $('a:nth-child(3)').offsetLeft - $('a').offsetLeft
  glide($('.reel'), stop)
  await until(() => $('.reel').scrollLeft > 20)
  $('a').focus()
  await until(() => !$('.reel').style.scrollSnapType)
  expect($('.reel').scrollLeft).toBeCloseTo(stop, 0)
})
