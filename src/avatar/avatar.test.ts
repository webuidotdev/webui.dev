import { expect, test } from 'vite-plus/test'
import { stage } from '../../test/stage.ts'

test('--size on a group sizes everyone in it', () => {
  const $ = stage(
    '<div class="avatars" style="--size: 4rem"><span class="avatar">A</span><span class="avatar">B</span></div>',
  )
  expect($('.avatar:last-child').getBoundingClientRect().width).toBe(64)
})
