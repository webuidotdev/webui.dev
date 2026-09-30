import { afterEach, describe, expect, it } from 'vitest'
import { keyboardInitiated, lastPointer, modality, useModality } from '../../../src/controllers/modality'
import { cleanup, h, inScope } from './harness'

afterEach(cleanup)

const key = (init: KeyboardEventInit) => window.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ...init }))
const pointer = (type: string, init: PointerEventInit = {}) => window.dispatchEvent(new PointerEvent(type, { bubbles: true, ...init }))

describe('modality', () => {
  it('follows the latest input: keys, presses and real pointer moves', () => {
    const { result } = inScope(() => useModality())
    expect(result.modality).toBe(modality)
    pointer('pointerdown', { clientX: 10, clientY: 10 })
    expect(modality()).toBe('pointer')
    key({ key: 'Enter' })
    expect(modality()).toBe('keyboard')
    expect(keyboardInitiated()).toBe(true)
    pointer('pointermove', { clientX: 30, clientY: 12 })
    expect(modality()).toBe('pointer')
    expect(lastPointer()).toEqual({ x: 30, y: 12 })
  })

  it('ignores a lone modifier and a pointermove that does not move (WebKit, a popover under a resting mouse)', () => {
    pointer('pointerdown', { clientX: 50, clientY: 50 })
    key({ key: 'ArrowDown' })
    key({ key: 'Shift', shiftKey: true })
    expect(modality()).toBe('keyboard')
    pointer('pointermove', { clientX: 50, clientY: 50 })
    expect(modality()).toBe('keyboard')
    pointer('pointermove', { clientX: 51, clientY: 50 })
    expect(modality()).toBe('pointer')
    document.body.append(h('div'))
  })
})
