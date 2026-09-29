import { afterEach, describe, expect, it, vi } from 'vitest'
import { createScrub, SPRING_RELEASE } from '../../../src/controllers/scrub'
import { cleanup, frame, h, stubMatchMedia } from './harness'

afterEach(() => {
  vi.restoreAllMocks()
  cleanup()
})

const SLIDE: Keyframe[] = [{ transform: 'translateX(0px)' }, { transform: 'translateX(100px)' }]

function box() {
  const el = h('div', {}, 'Toast')
  document.body.append(el)
  return el
}

const x = (el: Element) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m41

/** The output points of a `linear()` easing string. */
const points = (easing: string) =>
  easing
    .replace(/^linear\(|\)$/g, '')
    .split(',')
    .map((point) => Number.parseFloat(point))

describe('createScrub', () => {
  it('scrubs a paused Web Animation and never writes the style attribute', () => {
    const el = box()
    const scrub = createScrub(el, SLIDE)
    expect(scrub.animation.playState).toBe('paused')
    expect(x(el)).toBe(0)
    scrub.progress(0.5)
    expect(x(el)).toBeCloseTo(50, 1)
    expect(scrub.value).toBeCloseTo(0.5, 5)
    scrub.progress(4)
    expect(x(el)).toBeCloseTo(100, 1)
    scrub.progress(-1)
    expect(x(el)).toBe(0)
    expect(el.hasAttribute('style')).toBe(false)
  })

  it('releases with a spring that starts where the drag let go', async () => {
    const el = box()
    const scrub = createScrub(el, SLIDE)
    scrub.progress(0.3)
    const arrived = scrub.release({ to: 1, velocity: 2 })
    // The handoff has no jump: the spring starts at the release point.
    expect(scrub.value).toBeCloseTo(0.3, 3)
    const { easing } = scrub.animation.effect?.getTiming() ?? {}
    expect(easing).toMatch(/^linear\(/)
    expect(points(easing ?? '')[0]).toBeCloseTo(0.3, 3)
    expect(await arrived).toBe(true)
    expect(scrub.value).toBe(1)
    expect(x(el)).toBeCloseTo(100, 1)
    expect(el.hasAttribute('style')).toBe(false)
  })

  it('carries the release velocity into the spring', () => {
    const slow = createScrub(box(), SLIDE)
    const fast = createScrub(box(), SLIDE)
    slow.progress(0.2)
    fast.progress(0.2)
    void slow.release({ to: 1, velocity: 0 })
    void fast.release({ to: 1, velocity: 6 })
    // Ten ms in, the flicked element is already further along.
    const early = (scrub: typeof slow) => points(String(scrub.animation.effect?.getTiming().easing))[1] ?? 0
    expect(early(fast)).toBeGreaterThan(early(slow))
  })

  it('only overshoots with a bouncy spring', () => {
    const settle = createScrub(box(), SLIDE)
    const bounce = createScrub(box(), SLIDE)
    void settle.release({ to: 1, velocity: 3 })
    void bounce.release({ to: 1, velocity: 3, spring: SPRING_RELEASE })
    const peak = (scrub: typeof settle) => Math.max(...points(String(scrub.animation.effect?.getTiming().easing)))
    expect(peak(settle)).toBeLessThanOrEqual(1)
    expect(peak(bounce)).toBeGreaterThan(1)
  })

  it('lets a new drag grab the element mid-release', async () => {
    const el = box()
    const scrub = createScrub(el, SLIDE)
    const arrived = scrub.release({ to: 1 })
    await frame()
    await frame()
    await frame()
    const grabbed = scrub.value
    expect(grabbed).toBeGreaterThan(0)
    expect(grabbed).toBeLessThan(1)
    scrub.progress(grabbed)
    expect(await arrived).toBe(false)
    expect(scrub.animation.playState).toBe('paused')
    expect(scrub.value).toBeCloseTo(grabbed, 3)
    expect(x(el)).toBeCloseTo(grabbed * 100, 0)
  })

  it('releases instantly under reduced motion', async () => {
    stubMatchMedia((query) => query.includes('reduce'))
    const el = box()
    const scrub = createScrub(el, SLIDE)
    scrub.progress(0.6)
    const arrived = scrub.release({ to: 0, velocity: -3 })
    expect(scrub.value).toBe(0)
    expect(x(el)).toBe(0)
    expect(await arrived).toBe(true)
  })

  it('cancel() removes the effect so the element shows its CSS state', async () => {
    const el = box()
    const scrub = createScrub(el, SLIDE)
    scrub.progress(0.5)
    const arrived = scrub.release({ to: 1 })
    scrub.cancel()
    expect(await arrived).toBe(false)
    expect(el.getAnimations()).toHaveLength(0)
    expect(getComputedStyle(el).transform).toBe('none')
    // Scrubbing again revives it.
    scrub.progress(0.25)
    expect(x(el)).toBeCloseTo(25, 1)
  })
})
