import { afterEach, describe, expect, it, vi } from 'vitest'
import { claimScrub, releaseScrub, scrubOwner } from '../../../src/controllers/scroll-claims'
import { supportsScrollTimelines, useScrollScrub } from '../../../src/controllers/scroll-scrub'
import { supportsScrollTimelines as supportCheck } from '../../../src/controllers/scroll-support'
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

describe('useScrollScrub with a range', () => {
  it('scrubs over the range from layout, as animation-range would', async () => {
    withoutScrollTimelines()
    const { scroller, item } = scene()
    inScope(() => useScrollScrub(item, { source: scroller, range: 'entry' }))
    // entry: from scrollTop 200 (the item starts to enter) to 300 (fully in).
    await expect.poll(() => opacity(item)).toBe(0)
    scroller.scrollTop = 250
    await expect.poll(() => opacity(item)).toBeCloseTo(0.5, 1)
    scroller.scrollTop = 300
    await expect.poll(() => opacity(item)).toBe(1)
    scroller.scrollTop = 450
    await expect.poll(() => opacity(item)).toBe(1)
  })

  it('reads a parsed range and follows a range that changes', async () => {
    withoutScrollTimelines()
    const { scroller, item } = scene()
    const { ref } = await import('../../../src/reactivity')
    const range = ref<string>('contain')
    inScope(() => useScrollScrub(item, { source: scroller, range }))
    // contain: from 300 (fully in) to 400 (starts to leave).
    scroller.scrollTop = 350
    await expect.poll(() => opacity(item)).toBeCloseTo(0.5, 1)
    range.value = 'exit'
    // exit: from 400 to 500.
    await expect.poll(() => opacity(item)).toBe(0)
  })
})

describe('claimScrub', () => {
  it('lets the first owner scrub an animation, until it releases it', () => {
    const el = h('div', {}, 'Box')
    document.body.append(el)
    const animation = el.animate({ opacity: [0, 1] }, 1000)
    const first = {}
    const second = {}
    const released = vi.fn()
    expect(claimScrub(animation, first, released)).toBe(true)
    expect(claimScrub(animation, first)).toBe(true)
    expect(claimScrub(animation, second)).toBe(false)
    expect(scrubOwner(animation)).toBe(first)
    releaseScrub(animation, second)
    expect(released).not.toHaveBeenCalled()
    releaseScrub(animation, first)
    expect(released).toHaveBeenCalledTimes(1)
    expect(scrubOwner(animation)).toBeUndefined()
    expect(claimScrub(animation, second)).toBe(true)
  })

  it('keeps two scrubbers off one animation', async () => {
    withoutScrollTimelines()
    const { scroller, item } = scene()
    const other = {}
    const [animation] = item.getAnimations()
    if (animation) claimScrub(animation, other)
    inScope(() => useScrollScrub(item, { source: scroller }))
    scroller.scrollTop = 350
    await frame()
    await frame()
    // Someone else holds it: this scrubber left it alone.
    expect(animation?.playState).toBe('running')
    if (animation) releaseScrub(animation, other)
  })

  it('shares one claim between scrubbers that pass the same owner', async () => {
    withoutScrollTimelines()
    const { scroller, item } = scene()
    const owner = {}
    const [animation] = item.getAnimations()
    if (animation) claimScrub(animation, owner)
    inScope(() => useScrollScrub(item, { source: scroller, owner }))
    expect(animation?.playState).toBe('paused')
  })
})

describe('supportsScrollTimelines', () => {
  it('lives in a module without Motion and is re-exported', () => {
    expect(supportCheck).toBe(supportsScrollTimelines)
  })
})
