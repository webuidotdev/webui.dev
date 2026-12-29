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

test('from one button to the next it moves over, instead of a second one', async () => {
  const $ =
    stage(`<div style="margin: 4rem; display: flex; gap: 2rem"><button interestfor="a">A</button><button interestfor="b">B</button></div>
    <span id="a" popover="hint">Bold</span><span id="b" popover="hint">Italic</span>`)
  const moves = (hint: string) =>
    $(hint)
      .getAnimations()
      .filter((animation) => !(animation instanceof CSSTransition)).length
  await userEvent.hover($('button'))
  await until(() => $('#a').matches(':popover-open'))
  expect(moves('#a')).toBe(0)
  await userEvent.hover($('button:last-child'))
  await until(() => $('#b').matches(':popover-open') && moves('#b'))
  await until(() => !$('#a').matches(':popover-open'))
})
