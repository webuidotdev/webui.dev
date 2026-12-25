import { expect, test } from 'vite-plus/test'
import { stage } from '../../test/stage.ts'

test('--depth: 0 is flat', () => {
  const $ = stage('<div class="ui" id="flat" style="--depth: 0"><div class="card">A</div></div>')
  const shadows = getComputedStyle($('.card')).boxShadow
  expect(shadows.match(/\/ 0(\.0+)?\)/g)?.length).toBe(3)
})
