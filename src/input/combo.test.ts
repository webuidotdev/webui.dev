import { expect, test, vi } from 'vite-plus/test'
import { page, userEvent } from 'vite-plus/test/browser'
import { stage, until } from '../../test/stage.ts'

const combo = async (attributes = '') => {
  const $ = stage(`<form><label>Port <input list="ports" name="port" ${attributes}></label>
    <datalist id="ports"><option>Uno</option><option>Takamatsu</option><option value="KIX">Osaka <small>KIX</small></option></datalist></form>`)
  await until(() => $('input').role === 'combobox')
  return $
}
const shown = () =>
  [...document.querySelectorAll('option')].filter((option) => option.checkVisibility()).map(({ value }) => value)

test('opens on a press and closes on Escape', async () => {
  const $ = await combo()
  await page.getByRole('combobox').click()
  expect(shown()).toEqual(['Uno', 'Takamatsu', 'KIX'])
  expect($('input').ariaExpanded).toBe('true')
  await userEvent.keyboard('{Escape}')
  await until(() => !shown().length)
  expect($('input').ariaExpanded).toBe('false')
})

test('typing filters, arrows and Enter choose', async () => {
  const $ = await combo()
  const events: string[] = []
  for (const type of ['input', 'change']) $('input').addEventListener(type, () => events.push(type))
  await page.getByRole('combobox').click()
  await userEvent.keyboard('u')
  expect(shown()).toEqual(['Uno', 'Takamatsu'])
  await userEvent.keyboard('{ArrowDown}{ArrowDown}')
  expect($('input').getAttribute('aria-activedescendant')).toBe($('option:nth-child(2)').id)
  await userEvent.keyboard('{Enter}')
  expect($<HTMLInputElement>('input').value).toBe('Takamatsu')
  expect(new FormData($<HTMLFormElement>('form')).get('port')).toBe('Takamatsu')
  expect(events).toEqual(['input', 'input', 'change'])
  await until(() => !shown().length)
})

test('a press picks the value of an option, not its text', async () => {
  const $ = await combo()
  await page.getByRole('combobox').click()
  await page.getByRole('option').last().click()
  expect($<HTMLInputElement>('input').value).toBe('KIX')
})

test('search="startswith" looks at the beginning', async () => {
  await combo('search="startswith"')
  await page.getByRole('combobox').click()
  await userEvent.keyboard('t')
  expect(shown()).toEqual(['Takamatsu'])
})

test('options that come later show up in the open list', async () => {
  const $ = await combo()
  await page.getByRole('combobox').click()
  await userEvent.keyboard('na')
  await until(() => !shown().length)
  $('datalist').append(new Option('Nara'))
  await until(() => shown().length === 1)
})

test('a list inside the label does not get into the name', async () => {
  const $ = stage(`<label>Port <input list="ports"><datalist id="ports"><option>Uno</option></datalist></label>`)
  await until(() => $('input').role === 'combobox')
  await page.getByRole('combobox').click()
  expect(shown()).toEqual(['Uno'])
  expect($('input').ariaLabel).toBe('Port')
  $('input').blur()
  expect($('input').ariaLabel).toBe(null)
})

test('a choice from a list inside the label leaves the list closed', async () => {
  const $ = stage(`<label>Port <input list="ports"><datalist id="ports"><option>Uno</option></datalist></label>`)
  await until(() => $('input').role === 'combobox')
  await page.getByRole('combobox').click()
  await page.getByRole('option').click()
  expect($<HTMLInputElement>('input').value).toBe('Uno')
  expect($('input').ariaExpanded).toBe('false')
  expect(document.activeElement).toBe($('input'))
  await until(() => !shown().length)
})

test('accents and capitals do not matter', async () => {
  const $ = await combo()
  $('datalist').innerHTML = '<option>São Paulo</option><option>Zürich</option><option>Łódź</option>'
  await page.getByRole('combobox').click()
  await userEvent.keyboard('sao')
  expect(shown()).toEqual(['São Paulo'])
  await userEvent.keyboard('{Backspace}{Backspace}{Backspace}')
  await userEvent.keyboard('LOD')
  expect(shown()).toEqual(['Łódź'])
})

test('part="empty" shows and is said when nothing fits', async () => {
  const $ = await combo()
  $('datalist').insertAdjacentHTML('beforeend', '<p part="empty">No such port</p>')
  const said = vi.fn<(text: string) => void>()
  document.ariaNotify = said
  const empty = () => $('[part="empty"]').checkVisibility()
  await page.getByRole('combobox').click()
  expect(empty()).toBe(false)
  await userEvent.keyboard('uz')
  expect(empty()).toBe(true)
  expect(shown()).toEqual([])
  expect(said).toHaveBeenLastCalledWith('No such port')
  await userEvent.keyboard('{Backspace}')
  expect(empty()).toBe(false)
  expect(shown()).toEqual(['Uno', 'Takamatsu'])
  Reflect.deleteProperty(document, 'ariaNotify')
})

test('Enter that finishes a Japanese word picks nothing', async () => {
  const $ = await combo()
  await page.getByRole('combobox').click()
  await userEvent.keyboard('{ArrowDown}')
  const enter = (init: KeyboardEventInit) =>
    $('input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, ...init }))
  enter({ isComposing: true })
  // Safari ends the word first and then sends this one.
  enter({ keyCode: 229 } as KeyboardEventInit)
  expect($<HTMLInputElement>('input').value).toBe('')
  enter({})
  expect($<HTMLInputElement>('input').value).toBe('Uno')
})
