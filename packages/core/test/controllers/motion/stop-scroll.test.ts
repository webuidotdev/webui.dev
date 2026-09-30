import { afterEach, describe, expect, it } from 'vitest'
import { stopScroll } from '../../../src/controllers/stop-scroll'
import { cleanup, css, frame, h } from './harness'

afterEach(cleanup)

function scroller(extra = '') {
  css(`.stop { width: 100px; height: 100px; overflow: auto; scrollbar-width: none; } .stop > div { width: 1000px; height: 1000px; } ${extra}`)
  const el = h('div', { class: 'stop' }, h('div', {}, 'Big'))
  document.body.append(el)
  return el
}

describe('stopScroll', () => {
  it('stops a smooth scroll where it is', async () => {
    const el = scroller()
    el.scrollTo({ top: 800, behavior: 'smooth' })
    await frame()
    await frame()
    stopScroll(el)
    const stopped = el.scrollTop
    expect(stopped).toBeLessThan(800)
    await frame()
    await frame()
    await frame()
    expect(Math.abs(el.scrollTop - stopped)).toBeLessThan(1)
  })

  it('leaves a resting scroller where it is, at either end and right to left', () => {
    const el = scroller()
    stopScroll(el)
    expect([el.scrollLeft, el.scrollTop]).toEqual([0, 0])
    el.scrollTo({ left: 900, top: 900, behavior: 'instant' })
    stopScroll(el)
    expect([el.scrollLeft, el.scrollTop]).toEqual([900, 900])
    el.dir = 'rtl'
    el.scrollLeft = -900
    stopScroll(el)
    expect(el.scrollLeft).toBe(-900)
  })
})
