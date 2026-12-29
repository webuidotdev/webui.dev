import { expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { stage, until } from '../../test/stage.ts'

test('segments are radios: arrows move, the form gets the value', async () => {
  const $ =
    stage(`<form><fieldset class="segmented"><label><input type="radio" name="trip" value="one" checked>One</label>
    <label><input type="radio" name="trip" value="two">Two</label></fieldset></form>`)
  $('input').focus()
  await userEvent.keyboard('{ArrowRight}')
  expect(new FormData($<HTMLFormElement>('form')).get('trip')).toBe('two')
})

test('the whole label is the target', async () => {
  const $ = stage(
    '<label>Remind me <input type="checkbox" role="switch"></label><label class="chip"><input type="checkbox">Dog</label>',
  )
  $('label').click()
  $('.chip').click()
  await until(() => document.querySelectorAll(':checked').length === 2)
  expect($('.chip').getBoundingClientRect().height).toBeGreaterThanOrEqual(36)
})

test('a segment or a chip that is off does not show the box under its label', () => {
  stage(`<div class="segmented"><label><input type="radio" disabled>Week</label></div>
    <label class="chip"><input type="checkbox" disabled>Dog</label>`)
  for (const input of document.querySelectorAll('input')) expect(getComputedStyle(input).opacity).toBe('0')
})

test('radios look off until one of them is chosen', () => {
  const $ = stage(`<label><input type="radio" name="a" id="none">A</label>
    <label><input type="radio" name="b" id="off">B</label><label><input type="radio" name="b" id="on" checked>C</label>
    <label><input type="checkbox" id="some">D</label>`)
  $<HTMLInputElement>('#some').indeterminate = true
  const look = (selector: string) => getComputedStyle($(selector)).backgroundImage
  expect(look('#none')).toBe(look('#off'))
  expect(look('#none')).not.toBe(look('#on'))
  expect(look('#some')).toBe(look('#on'))
})
