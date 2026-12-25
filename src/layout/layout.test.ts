import { expect, test } from 'vite-plus/test'
import { stage, until } from '../../test/stage.ts'

test('plain CSS sets the space', () => {
  const $ = stage('<div class="stack" style="gap: 2rem"><p>A</p><p>B</p></div>')
  const [a, b] = $('.stack').children
  expect(b!.getBoundingClientRect().top - a!.getBoundingClientRect().bottom).toBe(32)
})

test('--min stays with its own grid', () => {
  const $ = stage('<div class="grid" style="--min: 5rem"><div class="grid" id="inner"></div></div>')
  expect(getComputedStyle($('#inner')).getPropertyValue('--min')).toBe('')
})

test('end moves an item to the far side', () => {
  const $ = stage('<div class="row"><button>A</button><button class="end">B</button></div>')
  expect($('.end').getBoundingClientRect().right).toBeCloseTo($('.row').getBoundingClientRect().right, 0)
})

test('a reel moves with buttons', async () => {
  const cards = '<div class="card">A</div>'.repeat(6)
  const $ = stage(`<div class="reel" id="r">${cards}</div><button command="--next" commandfor="r">→</button>`)
  $('button').click()
  await until(() => $('.reel').scrollLeft > 100)
})
