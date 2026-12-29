import { afterEach, expect, test, vi } from 'vite-plus/test'
import { stage, wait } from '../../test/stage.ts'
import { demos } from '../../test/demos.ts'
import './check.ts'

const warn = vi.spyOn(console, 'warn').mockReturnValue()
afterEach(() => warn.mockClear())
const said = async (html: string) => {
  stage(html)
  await wait(150)
  return warn.mock.calls.map((words) => words.at(-1) as string)
}

test.each([
  ['<button class="solid plain">A</button>', 'two looks'],
  ['<div class="card sunken soft">A</div>', 'sunken and soft'],
  ['<div class="reel tabs dots"><div aria-label="A">A</div></div>', 'tabs'],
  ['<dialog class="drawer start end">A</dialog>', 'two sides'],
  ['<a confirm href="#">A</a>', 'on a button'],
  ['<button data-confirm="Are you sure?">A</button>', 'hold or twice'],
  ['<form undo="Sent"><button confirm>A</button></form>', 'two times'],
  ['<input autosubmit aria-label="A">', 'maxlength'],
  ['<ul all="mail"></ul>', 'no checkbox'],
  ['<ol data-sortable><li>A</li></ol>', 'handle'],
])('%s', async (html, about) => {
  expect(await said(html)).toEqual([expect.stringContaining(about)])
})

test('undo without a place to ask in', () => {
  const $ = stage('<form undo="Sent" action="/nowhere"><button>A</button></form>')
  $('button').click()
  expect(warn.mock.lastCall?.at(-1)).toContain('<toast-region>')
})

test('every example of the documentation is clean', async () => {
  for (const { html } of demos) {
    stage(html)
    await wait(110)
  }
  expect(warn.mock.calls.map((words) => words.slice(1))).toEqual([])
})
