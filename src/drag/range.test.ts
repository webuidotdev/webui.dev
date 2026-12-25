import { expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { stage } from '../../test/stage.ts'

test('arrow keys move it and the output follows', async () => {
  const $ = stage('<input id="r" type="range" min="0" max="10" value="5" aria-label="R"><output for="r">5</output>')
  $('input').focus()
  await userEvent.keyboard('{ArrowRight}')
  expect($('output').textContent).toBe('6')
})
