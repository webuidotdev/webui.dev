import { afterEach, beforeEach, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { nextTick, ref } from '../../../src/reactivity'
import { useDismiss } from '../../../src/controllers/dismiss'
import { openLayers } from '../../../src/controllers/layers'
import { CloseWatcherShim } from '../../../src/modules/polyfills'
import { cleanup, h, inScope } from './harness'

// Safari has no CloseWatcher; `webui.dev/polyfills` installs a shim. Use it in every engine here.
const native = Object.getOwnPropertyDescriptor(window, 'CloseWatcher')

beforeEach(() => {
  Object.defineProperty(window, 'CloseWatcher', { value: CloseWatcherShim, configurable: true, writable: true })
})

afterEach(() => {
  cleanup()
  if (native) Object.defineProperty(window, 'CloseWatcher', native)
  else Reflect.deleteProperty(window, 'CloseWatcher')
})

it('dismisses only the topmost layer through the CloseWatcher shim', { retry: 2 }, async () => {
  const start = h('button', {}, 'Start')
  document.body.append(start)
  await userEvent.click(start)
  const log: string[] = []
  const layer = (name: string) => {
    const el = h('div', {}, name)
    document.body.append(el)
    const open = ref(true)
    inScope(() =>
      useDismiss(el, {
        enabled: open,
        onDismiss: (reason) => {
          log.push(`${name}:${reason}`)
          open.value = false
        },
      }),
    )
  }
  layer('a')
  layer('b')
  expect(openLayers.map((open) => open.watchesClose())).toEqual([true, true])

  await userEvent.keyboard('{Escape}')
  await expect.poll(() => log).toEqual(['b:escape'])
  await nextTick()
  await userEvent.keyboard('{Escape}')
  await expect.poll(() => log).toEqual(['b:escape', 'a:escape'])
})
