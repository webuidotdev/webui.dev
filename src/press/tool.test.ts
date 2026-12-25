import { expect, test, vi } from 'vite-plus/test'
import { stage, until } from '../../test/stage.ts'

test('an agent presses the same button as a person', async () => {
  const registerTool = vi.fn()
  Object.defineProperty(document, 'modelContext', { configurable: true, value: { registerTool } })
  const $ = stage('<button toolname="hold_seats" tooldescription="Hold both seats">Hold</button>')
  await until(() => registerTool.mock.calls.length)
  const [tool, { signal }] = registerTool.mock.calls[0]!
  expect(tool).toMatchObject({ name: 'hold_seats', description: 'Hold both seats' })

  let clicks = 0
  $('button').addEventListener('click', () => clicks++)
  expect(await tool.execute()).toBe('hold_seats: done.')
  expect(clicks).toBe(1)
  $<HTMLButtonElement>('button').disabled = true
  expect(await tool.execute()).toContain('not available')
  expect(clicks).toBe(1)

  $('button').remove()
  await until(() => signal.aborted)
})
