import { afterEach, describe, expect, it } from 'vitest'
import { useScrollState, type ScrollStateOptions } from '../../../src/controllers/scroll-state'
import { cleanup, css, frame, h, inScope } from './harness'

afterEach(cleanup)

const settle = async () => {
  await frame()
  await frame()
}

function area({ content = 400, ...options }: { content?: number } & ScrollStateOptions = {}) {
  css(`
    .area { height: 100px; overflow-y: auto; scrollbar-width: none; }
    .sentinel { height: 0; }
  `)
  const start = h('div', { class: 'sentinel' })
  const end = h('div', { class: 'sentinel' })
  const body = h('div', {}, 'Content')
  body.style.height = `${content}px`
  const scroller = h('div', { class: 'area' }, start, body, end)
  document.body.append(scroller)
  const { result, stop } = inScope(() => useScrollState(scroller, { start, end, ...options }))
  return { ...result, scroller, stop }
}

describe('useScrollState', () => {
  it('reads the edges from IntersectionObserver sentinels', async () => {
    const { scroller, atStart, atEnd, overflow } = area()
    // Right from setup, before the observer reports.
    expect(atStart.value).toBe(true)
    expect(atEnd.value).toBe(false)
    expect(overflow.value).toBe(true)
    scroller.scrollTop = 300
    await expect.poll(() => atEnd.value).toBe(true)
    await expect.poll(() => atStart.value).toBe(false)
    scroller.scrollTop = 120
    await expect.poll(() => atEnd.value).toBe(false)
    scroller.scrollTop = 0
    await expect.poll(() => atStart.value).toBe(true)
  })

  it('reports no overflow when the content fits', async () => {
    const { atStart, atEnd, overflow } = area({ content: 60 })
    await settle()
    expect(atStart.value).toBe(true)
    expect(atEnd.value).toBe(true)
    expect(overflow.value).toBe(false)
  })

  it('reports the scroll direction with hysteresis', async () => {
    const { scroller, direction } = area()
    expect(direction.value).toBe('none')
    scroller.scrollTop = 4
    await settle()
    // Below the 8 px threshold: jitter, not a direction.
    expect(direction.value).toBe('none')
    scroller.scrollTop = 60
    await expect.poll(() => direction.value).toBe('down')
    scroller.scrollTop = 54
    await settle()
    expect(direction.value).toBe('down')
    scroller.scrollTop = 30
    await expect.poll(() => direction.value).toBe('up')
    scroller.scrollTop = 200
    await expect.poll(() => direction.value).toBe('down')
  })

  it('reports left and right on the inline axis', async () => {
    css(`.row { width: 100px; overflow-x: auto; scrollbar-width: none; white-space: nowrap; } .row > div { display: inline-block; width: 400px; }`)
    const scroller = h('div', { class: 'row' }, h('div', {}, 'Wide'))
    document.body.append(scroller)
    const { result } = inScope(() => useScrollState(scroller, { axis: 'inline' }))
    expect(result.atStart.value).toBe(true)
    scroller.scrollLeft = 300
    await expect.poll(() => result.direction.value).toBe('right')
    expect(result.atEnd.value).toBe(true)
    scroller.scrollLeft = 100
    await expect.poll(() => result.direction.value).toBe('left')
    expect(result.atStart.value).toBe(false)
    expect(result.atEnd.value).toBe(false)
  })

  it('clears `scrolling` when scrolling ends', async () => {
    const { scroller, scrolling } = area()
    expect(scrolling.value).toBe(false)
    scroller.scrollTo({ top: 250, behavior: 'smooth' })
    await expect.poll(() => scrolling.value).toBe(true)
    await expect.poll(() => scrolling.value, { timeout: 3000 }).toBe(false)
    expect(scroller.scrollTop).toBe(250)
  })

  it('observes sentinels inside a shadow root', async () => {
    css(`.host { display: block; height: 100px; overflow-y: auto; scrollbar-width: none; } .tall { height: 500px; }`)
    const host = h('div', { class: 'host' }, h('div', { class: 'tall' }, 'Slotted content'))
    const root = host.attachShadow({ mode: 'open' })
    const start = document.createElement('div')
    const end = document.createElement('div')
    root.append(start, document.createElement('slot'), end)
    document.body.append(host)
    const { result } = inScope(() => useScrollState(host, { start, end }))
    host.scrollTop = 400
    await expect.poll(() => result.atEnd.value).toBe(true)
    expect(result.atStart.value).toBe(false)
    expect(result.overflow.value).toBe(true)
  })

  it('stops updating when its scope is disposed', async () => {
    const { scroller, direction, stop } = area()
    stop()
    scroller.scrollTop = 200
    await settle()
    await settle()
    expect(direction.value).toBe('none')
  })
})
