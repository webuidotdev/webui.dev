import { test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { stage, until } from '../../test/stage.ts'

test('a reel moves with buttons', async () => {
  const cards = '<div class="card">A</div>'.repeat(6)
  const $ = stage(`<div class="reel" id="r">${cards}</div><button command="--next" commandfor="r">→</button>`)
  $('button').click()
  await until(() => $('.reel').scrollLeft > 100)
})

test('a reel moves with the arrow keys', async () => {
  const $ = stage(
    `<div class="reel" tabindex="0" role="region" aria-label="R">${'<div class="card">A</div>'.repeat(6)}</div>`,
  )
  $('.reel').focus()
  await userEvent.keyboard('{ArrowRight}')
  await until(() => $('.reel').scrollLeft > 30)
})
