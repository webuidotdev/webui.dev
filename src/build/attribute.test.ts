import { afterEach, expect, test, vi } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { next, stage, wait } from '../../test/stage.ts'

/** A list to sort with the keyboard. Resolves with the order after one press of an arrow. */
async function sorted(attribute: string) {
  const $ = stage(`<ol ${attribute}><li>A <button part="handle">⠿</button></li><li>B</li></ol>`)
  await wait(0)
  $('button').focus()
  await userEvent.keyboard('{ArrowDown}')
  return $('ol').innerText.replace(/[^AB]/g, '')
}
const html = HTMLOListElement.prototype as { sortable?: unknown }
afterEach(() => {
  delete html.sortable
  vi.restoreAllMocks()
})

test.each(['sortable', 'sortable=""', 'data-sortable', 'data-sortable="true"'])('%s sorts', async (attribute) => {
  expect(await sorted(attribute)).toBe('BA')
})

test('the day HTML has the word, the short one is the browser’s and the long one stays ours', async () => {
  const warn = vi.spyOn(console, 'warn').mockReturnValue()
  Object.defineProperty(html, 'sortable', { value: false, configurable: true })
  expect(await sorted('sortable')).toBe('AB')
  expect(warn).toHaveBeenCalledOnce()
  expect(await sorted('data-sortable')).toBe('BA')
})

test('a form reads both too', async () => {
  const $ = stage('<ul><li><form data-optimistic="remove" action="/nowhere"><button>Remove</button></form></li></ul>')
  const start = next('actionstart')
  $('button').click()
  await start
  expect($('li').hidden).toBe(true)
  await next('actionend')
})
