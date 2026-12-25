import { expect, test } from 'vite-plus/test'
import { stage } from '../../test/stage.ts'

test('is as wide as its words, also in a stack', () => {
  const $ = stage('<div class="stack"><span class="badge">Draft</span></div>')
  expect($('.badge').getBoundingClientRect().width).toBeLessThan(100)
})
