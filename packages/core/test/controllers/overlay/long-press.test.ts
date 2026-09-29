import { afterEach, describe, expect, it, vi } from 'vitest'
import { useLongPress } from '../../../src/controllers/long-press'
import { cleanup, h, inScope, sleep } from './harness'

afterEach(cleanup)

function pointer(type: string, init: PointerEventInit = {}) {
  return new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    composed: true,
    pointerId: 1,
    pointerType: 'touch',
    isPrimary: true,
    clientX: 20,
    clientY: 20,
    ...init,
  })
}

function setup() {
  const target = h('button', {}, 'Message')
  document.body.append(target)
  const onLongPress = vi.fn<(event: PointerEvent) => void>()
  const { result, stop } = inScope(() => useLongPress(target, { delay: 60, tolerance: 10, onLongPress }))
  return { target, onLongPress, stop, ...result }
}

describe('useLongPress', () => {
  it('fires after the delay for touch, with the starting event', async () => {
    const { target, onLongPress, pressing } = setup()
    const down = pointer('pointerdown')
    target.dispatchEvent(down)
    expect(pressing.value).toBe(true)
    await sleep(30)
    expect(onLongPress).not.toHaveBeenCalled()
    await expect.poll(() => onLongPress.mock.calls.length).toBe(1)
    expect(onLongPress).toHaveBeenCalledWith(down)
    expect(pressing.value).toBe(false)
  })

  it('works for pens and ignores the mouse', async () => {
    const { target, onLongPress } = setup()
    target.dispatchEvent(pointer('pointerdown', { pointerType: 'mouse' }))
    await sleep(100)
    expect(onLongPress).not.toHaveBeenCalled()
    target.dispatchEvent(pointer('pointerdown', { pointerType: 'pen' }))
    await expect.poll(() => onLongPress.mock.calls.length).toBe(1)
  })

  it('cancels when the pointer moves past the tolerance, lifts early or is taken over', async () => {
    const { target, onLongPress, pressing } = setup()
    target.dispatchEvent(pointer('pointerdown'))
    target.dispatchEvent(pointer('pointermove', { clientX: 25, clientY: 25 }))
    expect(pressing.value).toBe(true)
    target.dispatchEvent(pointer('pointermove', { clientX: 40, clientY: 20 }))
    expect(pressing.value).toBe(false)

    target.dispatchEvent(pointer('pointerdown'))
    target.dispatchEvent(pointer('pointerup'))

    target.dispatchEvent(pointer('pointerdown'))
    target.dispatchEvent(pointer('pointercancel'))

    target.dispatchEvent(pointer('pointerdown'))
    target.dispatchEvent(pointer('pointerdown', { pointerId: 2, isPrimary: false }))
    await sleep(120)
    expect(onLongPress).not.toHaveBeenCalled()
  })

  it('suppresses the native menu while pressing and the click after the release', async () => {
    const { target, onLongPress } = setup()
    const onClick = vi.fn<(event: MouseEvent) => void>()
    target.addEventListener('click', onClick)
    target.dispatchEvent(pointer('pointerdown'))
    const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    target.dispatchEvent(menu)
    expect(menu.defaultPrevented).toBe(true)
    await expect.poll(() => onLongPress.mock.calls.length).toBe(1)
    target.dispatchEvent(pointer('pointerup'))
    const click = new MouseEvent('click', { bubbles: true, cancelable: true })
    target.dispatchEvent(click)
    expect(click.defaultPrevented).toBe(true)
    expect(onClick).not.toHaveBeenCalled()
    // Only that one click.
    target.click()
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('leaves clicks and menus alone for short presses, and stops with its scope', async () => {
    const { target, onLongPress, stop } = setup()
    const onClick = vi.fn<(event: MouseEvent) => void>()
    target.addEventListener('click', onClick)
    target.dispatchEvent(pointer('pointerdown'))
    target.dispatchEvent(pointer('pointerup'))
    target.click()
    expect(onClick).toHaveBeenCalledTimes(1)
    const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    target.dispatchEvent(menu)
    expect(menu.defaultPrevented).toBe(false)
    stop()
    target.dispatchEvent(pointer('pointerdown'))
    await sleep(100)
    expect(onLongPress).not.toHaveBeenCalled()
  })
})
