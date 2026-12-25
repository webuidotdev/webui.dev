import { test } from 'vite-plus/test'
import { stage, until } from '../../test/stage.ts'

test('an edge fades only while there is more', async () => {
  const $ = stage(
    '<div class="scroll" style="block-size: 100px" tabindex="0"><div style="block-size: 500px">A</div></div>',
  )
  if (!CSS.supports('animation-timeline', 'scroll()')) return
  const fade = (edge: string) => Number.parseFloat(getComputedStyle($('.scroll')).getPropertyValue(`--fade-${edge}`))
  await until(() => fade('start') === 0 && fade('end') > 0)
  $('.scroll').scrollTop = 400
  await until(() => fade('start') > 0 && fade('end') === 0)
})
