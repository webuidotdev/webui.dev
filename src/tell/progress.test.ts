import { expect, test } from 'vite-plus/test'
import { stage } from '../../test/stage.ts'

test('a ring reads its value from the attribute', () => {
  const $ = stage('<progress class="ring" value="0.25" aria-label="P"></progress>')
  if (!CSS.supports('width', 'attr(value type(<number>), 0)')) return
  expect(getComputedStyle($('progress')).backgroundImage).toContain('90deg')
})

test('text under a skeleton keeps its size', () => {
  const $ = stage('<p id="a">Maya Chen</p><p id="b" class="skeleton">Maya Chen</p>')
  expect($('#a').getBoundingClientRect().height).toBe($('#b').getBoundingClientRect().height)
})
