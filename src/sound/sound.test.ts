import { afterEach, expect, test, vi } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { stage } from '../../test/stage.ts'

afterEach(() => vi.restoreAllMocks())

test('is silent by default, and plays at the volume from CSS', async () => {
  const start = vi.spyOn(OscillatorNode.prototype, 'start')
  const $ = stage('<button>A</button>')
  await userEvent.click($('button'))
  expect(start).not.toHaveBeenCalled()
  $('button').style.setProperty('--sound', '0.1')
  await userEvent.click($('button'))
  expect(start).toHaveBeenCalledOnce()
})

test('a script makes no sound', () => {
  const start = vi.spyOn(OscillatorNode.prototype, 'start')
  const $ = stage('<button style="--sound: 1">A</button>')
  $('button').click()
  expect(start).not.toHaveBeenCalled()
})
