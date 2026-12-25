import { expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { stage } from '../../test/stage.ts'

test('a key focuses a field and presses a button', async () => {
  const $ = stage('<input id="s" aria-keyshortcuts="/"><button aria-keyshortcuts="Control+J">A</button>')
  let clicks = 0
  $('button').addEventListener('click', () => clicks++)
  await userEvent.keyboard('/')
  expect(document.activeElement).toBe($('#s'))
  await userEvent.keyboard('{Control>}j{/Control}')
  expect(clicks).toBe(1)
})

test('a letter does nothing while the user types, nor when the target is hidden', async () => {
  const $ = stage(
    '<input id="t"><button aria-keyshortcuts="k">A</button><button aria-keyshortcuts="j" hidden>B</button>',
  )
  let clicks = 0
  document.body.addEventListener('click', () => clicks++)
  $('#t').focus()
  await userEvent.keyboard('k')
  $('#t').blur()
  await userEvent.keyboard('j')
  expect(clicks).toBe(0)
  await userEvent.keyboard('k')
  expect(clicks).toBe(1)
})
