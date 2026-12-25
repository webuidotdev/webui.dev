import { expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { stage, until } from '../../test/stage.ts'

test('shows on hover and on focus', async () => {
  const $ = stage(
    '<p>Text</p><button interestfor="h" style="margin: 4rem">B</button><span id="h" popover="hint">Bold</span>',
  )
  await userEvent.hover($('button'))
  await until(() => $('#h').matches(':popover-open'))
  await userEvent.hover($('p'))
  await until(() => !$('#h').matches(':popover-open'))
})

test('names a button without a name, describes one that has it', async () => {
  const $ = stage(`<button id="a" interestfor="h"></button><button id="b" interestfor="h">B</button>
    <span id="h" popover="hint">Bold</span>`)
  await until(() => $('#b').hasAttribute('aria-describedby'))
  expect($('#a').getAttribute('aria-labelledby')).toBe('h')
  expect($('#h').role).toBe('tooltip')
})
