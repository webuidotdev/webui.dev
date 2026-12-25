import { expect, test } from 'vite-plus/test'
import { drag as pull, stage, until, wait } from '../../test/stage.ts'
import { drag } from './gesture.ts'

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

test('the click that ends a drag is not a press', async () => {
  const $ = reel()
  let clicks = 0
  $('.reel').addEventListener('click', () => clicks++)
  await pull($('a'), -100, 0)
  $('a').click()
  expect(clicks).toBe(0)
  await wait(20)
  $('a').addEventListener('click', (event) => event.preventDefault())
  $('a').click()
  expect(clicks).toBe(1)
})
