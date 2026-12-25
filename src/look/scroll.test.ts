import { expect, test } from 'vite-plus/test'
import { stage, wait } from '../../test/stage.ts'

test('an edge fades only while there is more', async () => {
  const $ = stage(
    '<div class="scroll" style="block-size: 100px" tabindex="0"><div style="block-size: 500px">A</div></div>',
  )
  if (!CSS.supports('animation-timeline', 'scroll()')) return
  const fade = (edge: string) => Number.parseFloat(getComputedStyle($('.scroll')).getPropertyValue(`--fade-${edge}`))
  await wait(50)
  expect([fade('start'), fade('end') > 0]).toEqual([0, true])
  $('.scroll').scrollTop = 400
  await wait(50)
  expect([fade('start') > 0, fade('end')]).toEqual([true, 0])
})
