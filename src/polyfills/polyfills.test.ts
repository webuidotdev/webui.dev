import { expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { stage, until, wait } from '../../test/stage.ts'
import { ready } from './polyfills.ts'

test('arrows move in a focusgroup of your own', async () => {
  const $ = stage('<div focusgroup="toolbar" aria-label="T"><button>A</button><button id="b">B</button></div>')
  await wait(50)
  $('button').focus()
  await userEvent.keyboard('{ArrowRight}')
  await until(() => document.activeElement === $('#b'))
})

test('after them every browser has the same APIs', async () => {
  await ready
  expect('commandForElement' in HTMLButtonElement.prototype).toBe(true)
  expect('interestForElement' in HTMLButtonElement.prototype).toBe(true)
  expect('closedBy' in HTMLDialogElement.prototype).toBe(true)
})
