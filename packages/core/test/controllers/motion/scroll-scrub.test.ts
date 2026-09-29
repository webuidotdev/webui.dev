import { afterEach, describe, expect, it, vi } from 'vitest'
import { supportsScrollTimelines, useScrollScrub } from '../../../src/controllers/scroll-scrub'
import { cleanup, css, frame, h, inScope } from './harness'

afterEach(() => {
  vi.restoreAllMocks()
  cleanup()
})

/** Forces the fallback, as in an engine without scroll-driven animations. */
const withoutScrollTimelines = () => vi.spyOn(CSS, 'supports').mockReturnValue(false)

const opacity = (el: Element) => Number(getComputedStyle(el).opacity)

/**
 * A 200 px scroller: 400 px of space, the 100 px item, 400 px of space. The item's `view()` range
 * runs from scrollTop 200 (its top meets the bottom edge) to 500 (its bottom meets the top edge).
 * Like authors' CSS in an engine without `animation-timeline`, the fade runs on time.
 */
function scene(animation = 'fade 1s linear both') {
  css(`
    @keyframes fade { from { opacity: 0; } to { opacity: 1; } }
    .scroller { position: relative; height: 200px; overflow-y: auto; scrollbar-width: none; }
    .space { height: 400px; }
    .item { height: 100px; }
    .item.animated { animation: ${animation}; }
  `)
  const item = h('div', { class: 'item animated' }, 'Item')
  const scroller = h('div', { class: 'scroller' }, h('div', { class: 'space' }), item, h('div', { class: 'space' }))
  document.body.append(scroller)
  return { scroller, item }
}

describe('useScrollScrub', () => {
  it('does nothing where scroll-driven animations are native', () => {
    vi.spyOn(CSS, 'supports').mockReturnValue(true)
    const { item } = scene()
    const { result } = inScope(() => useScrollScrub(item))
    expect(supportsScrollTimelines()).toBe(true)
    expect(result.active.value).toBe(false)
    expect(item.getAnimations()[0]?.playState).toBe('running')
  })

  it('scrubs the element’s own CSS animations by its view progress', async () => {
    withoutScrollTimelines()
    const { scroller, item } = scene()
    const { result } = inScope(() => useScrollScrub(item, { source: scroller }))
    expect(result.active.value).toBe(true)
    const [animation] = item.getAnimations()
    expect(animation?.playState).toBe('paused')
    await expect.poll(() => opacity(item)).toBe(0)
    scroller.scrollTop = 350
    await expect.poll(() => opacity(item)).toBeCloseTo(0.5, 1)
    scroller.scrollTop = 275
    await expect.poll(() => opacity(item)).toBeCloseTo(0.25, 1)
    scroller.scrollTop = 600
    await expect.poll(() => opacity(item)).toBe(1)
    // Still paused: scroll drives it, not time.
    expect(animation?.playState).toBe('paused')
    expect(item.hasAttribute('style')).toBe(false)
  })

  it('follows the source’s scroll progress with `timeline: scroll`', async () => {
    withoutScrollTimelines()
    const { scroller, item } = scene()
    inScope(() => useScrollScrub(item, { source: scroller, timeline: 'scroll' }))
    // Scroll range: 900 − 200 = 700 px.
    scroller.scrollTop = 175
    await expect.poll(() => opacity(item)).toBeCloseTo(0.25, 1)
    scroller.scrollTop = 700
    await expect.poll(() => opacity(item)).toBe(1)
  })

  it('gives `auto`-duration animations a length to scrub', async () => {
    withoutScrollTimelines()
    const { scroller, item } = scene('fade linear both')
    inScope(() => useScrollScrub(item, { source: scroller }))
    expect(Number(item.getAnimations()[0]?.effect?.getTiming().duration)).toBeGreaterThan(0)
    scroller.scrollTop = 350
    await expect.poll(() => opacity(item)).toBeCloseTo(0.5, 1)
  })

  it('picks up animations that start later, and finds the scroller itself', async () => {
    withoutScrollTimelines()
    const { scroller, item } = scene()
    item.classList.remove('animated')
    inScope(() => useScrollScrub(item))
    scroller.scrollTop = 350
    await frame()
    item.classList.add('animated')
    await expect.poll(() => item.getAnimations()[0]?.playState).toBe('paused')
    await expect.poll(() => opacity(item)).toBeCloseTo(0.5, 1)
  })

  it('only scrubs the animations the filter accepts', async () => {
    withoutScrollTimelines()
    css(`@keyframes spin { to { rotate: 1turn; } }`)
    const { scroller, item } = scene('fade 1s linear both, spin 1s linear infinite')
    inScope(() => useScrollScrub(item, { source: scroller, filter: (animation) => animation.animationName === 'fade' }))
    const byName = (name: string) => item.getAnimations().find((animation) => (animation as CSSAnimation).animationName === name)
    expect(byName('fade')?.playState).toBe('paused')
    expect(byName('spin')?.playState).toBe('running')
  })
})
