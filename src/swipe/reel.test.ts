import { test } from 'vite-plus/test'
import { stage, until } from '../../test/stage.ts'

test('a reel moves with buttons', async () => {
  const cards = '<div class="card">A</div>'.repeat(6)
  const $ = stage(`<div class="reel" id="r">${cards}</div><button command="--next" commandfor="r">→</button>`)
  $('button').click()
  await until(() => $('.reel').scrollLeft > 100)
})
