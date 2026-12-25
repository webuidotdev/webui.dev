import { expect, test } from 'vite-plus/test'
import { stage } from '../../test/stage.ts'

test('the whole row is a target of 44 px or more', () => {
  const $ = stage('<ul class="list"><li><a href="#a">A</a></li></ul>')
  expect($('a').getBoundingClientRect().height).toBeGreaterThanOrEqual(44)
  expect($('a').getBoundingClientRect().width).toBeCloseTo($('ul').clientWidth, 0)
})

test('the first visible row has no line above it', () => {
  const $ = stage('<ul class="list"><li hidden>A</li><li id="b">B</li><li id="c">C</li></ul>')
  expect(getComputedStyle($('#b')).borderBlockStartWidth).toBe('0px')
  expect(getComputedStyle($('#c')).borderBlockStartWidth).toBe('1px')
})
