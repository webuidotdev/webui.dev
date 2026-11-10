// useScrollLock: wheel and touch moves are stopped outside the layer and where nothing in it can
// scroll that way; scrolling inside the layer still works; locks stack.
import { afterEach, describe, expect, it } from 'vitest'
import { shallowRef } from '../../../src/reactivity'
import { useScrollLock } from '../../../src/controllers/scroll-lock'
import { h, inScope } from './harness'

afterEach(() => document.body.replaceChildren())

function wheel(target: Element, deltaY: number) {
  const event = new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true })
  target.dispatchEvent(event)
  return event.defaultPrevented
}

function layer() {
  const content = h('div', {}, 'Long content')
  content.style.cssText = 'block-size: 400px'
  const scroller = h('div', {}, content)
  scroller.style.cssText = 'overflow-y: auto; block-size: 100px'
  const sheet = h('div', {}, scroller, h('p', {}, 'Footer'))
  document.body.append(sheet, h('p', {}, 'Page'))
  return { sheet, scroller, content, page: document.body.lastElementChild! }
}

describe('useScrollLock', () => {
  it('stops wheel scrolling outside the layer and at the ends of its scroller, only while active', () => {
    const { sheet, scroller, content, page } = layer()
    const active = shallowRef(true)
    const { stop } = inScope(() => useScrollLock(active, () => sheet))
    expect(wheel(page, 40)).toBe(true)
    expect(wheel(sheet.querySelector('p')!, 40)).toBe(true)
    expect(wheel(content, 40)).toBe(false)
    expect(wheel(content, -40)).toBe(true)
    scroller.scrollTop = scroller.scrollHeight
    expect(wheel(content, 40)).toBe(true)
    expect(wheel(content, -40)).toBe(false)
    active.value = false
    return Promise.resolve().then(() => {
      expect(wheel(page, 40)).toBe(false)
      stop()
    })
  })

  it('holds while any lock is active', async () => {
    const { sheet, page } = layer()
    const first = inScope(() => useScrollLock(true, () => sheet))
    const second = inScope(() => useScrollLock(true, () => sheet))
    first.stop()
    expect(wheel(page, 40)).toBe(true)
    second.stop()
    expect(wheel(page, 40)).toBe(false)
  })
})
