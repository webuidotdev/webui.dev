import { expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { stage } from '../../test/stage.ts'

test('the text of a field is 16 px, so a phone does not zoom in', () => {
  const $ = stage('<input><select></select><textarea></textarea>')
  for (const name of ['input', 'select', 'textarea']) expect(getComputedStyle($(name)).fontSize).toBe('16px')
})

test('a code is one field that takes a paste', async () => {
  const $ = stage(
    '<input class="code" maxlength="6" inputmode="numeric" autocomplete="one-time-code" aria-label="Code">',
  )
  await userEvent.fill($('input'), '482193')
  expect($<HTMLInputElement>('input').value).toBe('482193')
  expect($('input').scrollWidth).toBeLessThanOrEqual($('input').clientWidth + 1)
})

test('a file area takes files on all of its surface', () => {
  const $ = stage('<label class="drop">Drop a photo<input type="file"></label>')
  const area = $('label').getBoundingClientRect()
  expect(document.elementFromPoint(area.left + 8, area.top + 8)).toBe($('input'))
})
