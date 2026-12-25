import { expect, test } from 'vite-plus/test'
import { ready } from './polyfills.ts'

test('after them every browser has the same APIs', async () => {
  await ready
  expect('commandForElement' in HTMLButtonElement.prototype).toBe(true)
  expect('interestForElement' in HTMLButtonElement.prototype).toBe(true)
  expect('closedBy' in HTMLDialogElement.prototype).toBe(true)
})
