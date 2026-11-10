// usePress: pointer, touch and keyboard presses, leaving and re-entering, cancel and disabled.
import { afterEach, describe, expect, it } from 'vitest'
import { shallowRef } from '../../../src/reactivity'
import { usePress, type PressSource } from '../../../src/controllers/press'
import { h, inScope } from './harness'

afterEach(() => document.body.replaceChildren())

function setup(disabled = shallowRef(false)) {
  const el = h('div', { tabindex: '0' }, 'Row')
  el.style.cssText = 'inline-size: 100px; block-size: 40px'
  document.body.append(el)
  const log: string[] = []
  const { result, stop } = inScope(() =>
    usePress(el, {
      disabled,
      onPressStart: ({ source }) => log.push(`start:${source}`),
      onPressEnd: ({ canceled }) => log.push(canceled ? 'cancel' : 'end'),
      onPress: ({ source }: { source: PressSource }) => log.push(`press:${source}`),
    }),
  )
  const box = el.getBoundingClientRect()
  const at = (x: number, y: number) => ({ clientX: box.left + x, clientY: box.top + y })
  const pointer = (type: string, x = 10, y = 10, pointerType = 'mouse') =>
    el.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, pointerId: 1, pointerType, button: 0, ...at(x, y) }))
  const key = (type: 'keydown' | 'keyup', key: string) => el.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true }))
  return { el, log, pressed: result.pressed, pointer, key, stop }
}

describe('usePress', () => {
  it('presses on release over the target, for mouse and touch', () => {
    const { log, pressed, pointer } = setup()
    pointer('pointerdown')
    expect(pressed.value).toBe(true)
    pointer('pointerup')
    pointer('pointerdown', 10, 10, 'touch')
    pointer('pointerup', 10, 10, 'touch')
    expect(log).toEqual(['start:mouse', 'end', 'press:mouse', 'start:touch', 'end', 'press:touch'])
    expect(pressed.value).toBe(false)
  })

  it('lets go when the pointer leaves, takes it again on return, and cancels a release outside', () => {
    const { log, pointer } = setup()
    pointer('pointerdown')
    pointer('pointermove', 300, 10)
    pointer('pointermove', 20, 10)
    pointer('pointermove', 300, 10)
    pointer('pointerup', 300, 10)
    expect(log).toEqual(['start:mouse', 'cancel', 'start:mouse', 'cancel'])
  })

  it('a touch the browser takes for a scroll is canceled', () => {
    const { log, pointer } = setup()
    pointer('pointerdown', 10, 10, 'touch')
    pointer('pointercancel', 10, 10, 'touch')
    expect(log).toEqual(['start:touch', 'cancel'])
  })

  it('Enter presses at once; Space presses on release and is canceled by blur', () => {
    const { el, log, key } = setup()
    el.focus()
    key('keydown', 'Enter')
    key('keydown', ' ')
    key('keyup', ' ')
    key('keydown', ' ')
    el.blur()
    expect(log).toEqual(['start:keyboard', 'end', 'press:keyboard', 'start:keyboard', 'end', 'press:keyboard', 'start:keyboard', 'cancel'])
  })

  it('ignores presses while disabled, and stops listening when stopped', () => {
    const disabled = shallowRef(true)
    const { log, pointer, key, stop } = setup(disabled)
    pointer('pointerdown')
    pointer('pointerup')
    key('keydown', 'Enter')
    disabled.value = false
    stop()
    pointer('pointerdown')
    expect(log).toEqual([])
  })
})
