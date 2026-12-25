import './pages.css'
import './pages.ts'
import { expect, test } from 'vite-plus/test'

test('going back plays the transition in reverse', () => {
  const types = new Set<string>()
  const reveal = Object.assign(new Event('pagereveal'), { viewTransition: { types } })
  const activation = { navigationType: 'traverse', from: { index: 1 }, entry: { index: 2 } }
  Object.defineProperty(navigation, 'activation', { configurable: true, value: activation })
  dispatchEvent(reveal)
  expect([...types]).toEqual([])
  activation.entry.index = 0
  dispatchEvent(reveal)
  expect([...types]).toEqual(['back'])
})
