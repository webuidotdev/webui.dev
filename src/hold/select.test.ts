import { expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { point, stage, wait } from '../../test/stage.ts'

const list = () =>
  stage(
    `<ul class="list" hold-select>${[1, 2, 3, 4, 5].map((id) => `<li id="r${id}"><label><input type="checkbox" value="${id}"> ${id}</label></li>`).join('')}</ul>`,
  )
const chosen = () => [...document.querySelectorAll<HTMLInputElement>(':checked')].map(({ value }) => value).join('')

test('hold a row, slide over others, and back', async () => {
  const $ = list()
  await wait(0)
  const changes: string[] = []
  $('ul').addEventListener('change', ({ target }) => changes.push((target as HTMLInputElement).value))
  point('pointerdown', $('#r2'))
  await wait(400)
  expect(chosen()).toBe('2')
  point('pointermove', $('#r4'))
  expect(chosen()).toBe('234')
  point('pointermove', $('#r3'))
  expect(chosen()).toBe('23')
  point('pointerup', $('#r3'))
  expect(changes).toEqual(['2', '3', '4', '4'])
})

test('a finger that moves at once scrolls and selects nothing', async () => {
  const $ = list()
  await wait(0)
  point('pointerdown', $('#r1'))
  point('pointermove', $('#r3'))
  await wait(400)
  point('pointerup', $('#r3'))
  expect(chosen()).toBe('')
})

test('a mouse drags across the boxes', async () => {
  const $ = list()
  await wait(0)
  point('pointerdown', $('#r1 input'), { pointerType: 'mouse' })
  point('pointermove', $('#r3 input'), { pointerType: 'mouse' })
  point('pointerup', $('#r3 input'), { pointerType: 'mouse' })
  expect(chosen()).toBe('123')
})

test('Shift takes everything between, with a click and with arrows', async () => {
  const $ = list()
  await wait(0)
  await userEvent.click($('#r2 input'))
  await userEvent.click($('#r4 input'), { modifiers: ['Shift'] })
  expect(chosen()).toBe('234')
  await userEvent.keyboard('{Shift>}{ArrowDown}{/Shift}')
  expect(chosen()).toBe('2345')
  expect(document.activeElement).toBe($('#r5 input'))
})

test('around radios the choice follows the finger', async () => {
  const $ = stage(
    `<fieldset class="segmented" hold-select>${['a', 'b', 'c']
      .map((value) => `<label id="${value}"><input type="radio" name="r" value="${value}">${value}</label>`)
      .join('')}</fieldset>`,
  )
  await wait(0)
  point('pointerdown', $('#a'))
  point('pointermove', $('#b'))
  expect(chosen()).toBe('b')
  point('pointermove', $('#c'))
  point('pointerup', $('#c'))
  expect(chosen()).toBe('c')
})

test('Home, End and Ctrl+A, in any alphabet', async () => {
  const $ = list()
  await wait(0)
  await userEvent.click($('#r2 input'))
  await userEvent.keyboard('{Shift>}{End}{/Shift}')
  expect(chosen()).toBe('2345')
  expect(document.activeElement).toBe($('#r5 input'))
  await userEvent.keyboard('{Home}')
  expect(document.activeElement).toBe($('#r1 input'))
  await userEvent.keyboard('{Control>}a{/Control}')
  expect(chosen()).toBe('12345')
  const press = { key: 'ф', code: 'KeyA', metaKey: true, bubbles: true, cancelable: true }
  document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', press))
  expect(chosen()).toBe('')
})
