import { afterEach, describe, expect, it, vi } from 'vitest'
import { createScrub, createTranslateTrack, SPRING_RELEASE } from '../../../src/controllers/scrub'
import { SPRING_DEFAULT as SPRING_FROM_SPRINGS, physics, settleSpring, springCurve } from '../../../src/controllers/springs'
import { SPRING_DEFAULT } from '../../../src/controllers/scrub'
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

  it('plays the default spring from rest under reduced motion, never the bounce', async () => {
    stubMatchMedia((query) => query.includes('reduce'))
    const el = box()
    const scrub = createScrub(el, SLIDE)
    scrub.progress(0.6)
    const arrived = scrub.release({ to: 0, velocity: -3, spring: SPRING_RELEASE })
    // Gentler, not a jump: it starts where the drag let go.
    expect(scrub.value).toBeCloseTo(0.6, 3)
    const easing = String(scrub.animation.effect?.getTiming().easing)
    expect(easing).toMatch(/^linear\(/)
    // No throw and no bounce: it never passes the target.
    expect(Math.min(...points(easing))).toBeGreaterThanOrEqual(0)
    // From rest: the first step is smaller than a thrown release's.
    const thrown = createScrub(box(), SLIDE)
    vi.restoreAllMocks()
    thrown.progress(0.6)
    void thrown.release({ to: 0, velocity: -3 })
    const first = (value: string) => 0.6 - (points(value)[1] ?? 0)
    expect(first(easing)).toBeLessThan(first(String(thrown.animation.effect?.getTiming().easing)))
    expect(await arrived).toBe(true)
    expect(scrub.value).toBeCloseTo(0, 6)
    expect(x(el)).toBeCloseTo(0, 3)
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

describe('springs', () => {
  it('keeps the spring values in a module without Motion, re-exported where they were', () => {
    expect(SPRING_DEFAULT).toBe(SPRING_FROM_SPRINGS)
    expect(SPRING_DEFAULT).toEqual({ duration: 0.4, bounce: 0 })
  })

  it('maps the perceptual spring to physics: ω = 2π / (1.2 · duration), ζ = 1 − bounce', () => {
    const { stiffness, damping, mass } = physics({ duration: 0.4, bounce: 0 })
    const omega = (2 * Math.PI) / 0.48
    expect(mass).toBe(1)
    expect(stiffness).toBeCloseTo(omega * omega, 6)
    expect(damping / (2 * Math.sqrt(stiffness))).toBeCloseTo(1, 6)
    expect(physics(SPRING_RELEASE).damping / (2 * Math.sqrt(physics(SPRING_RELEASE).stiffness))).toBeCloseTo(0.8, 6)
  })

  it('solves the curve from the start velocity, and only bounces with bounce', () => {
    const still = springCurve(0, 100, 0)
    const thrown = springCurve(0, 100, 2)
    expect(still(0)).toBeCloseTo(0, 6)
    expect(thrown(10)).toBeGreaterThan(still(10))
    const samples = (curve: (ms: number) => number) => Array.from({ length: 200 }, (_, i) => curve(i * 10))
    // A critically damped spring passes the target only when thrown hard at it.
    expect(Math.max(...samples(springCurve(0, 100, 0.3)))).toBeLessThanOrEqual(100.0001)
    expect(Math.max(...samples(springCurve(0, 100, 0.3, SPRING_RELEASE)))).toBeGreaterThan(100)
    expect(samples(still).at(-1)).toBeCloseTo(100, 3)
  })

  it('settles a value once a frame and can be stopped', async () => {
    const values: number[] = []
    const run = settleSpring(0, 200, { velocity: 1 }, (value) => values.push(value))
    await frame()
    await frame()
    expect(values.length).toBeGreaterThan(0)
    expect(values[0]).toBeGreaterThan(0)
    expect(await run.done).toBe(true)
    expect(values.at(-1)).toBe(200)
    expect(run.value).toBe(200)

    const stopped: number[] = []
    const interrupted = settleSpring(0, 200, {}, (value) => stopped.push(value))
    await frame()
    interrupted.stop()
    const count = stopped.length
    await frame()
    await frame()
    expect(await interrupted.done).toBe(false)
    expect(stopped.length).toBe(count)
  })

  it('arrives at once when there is nothing to move', async () => {
    const values: number[] = []
    const run = settleSpring(50, 50, {}, (value) => values.push(value))
    expect(values).toEqual([50])
    expect(await run.done).toBe(true)
  })
})

describe('createTranslateTrack', () => {
  const offset = (el: Element) => getComputedStyle(el).translate

  it('holds an element at an offset without writing its style', () => {
    const el = box()
    const track = createTranslateTrack(el)
    track.set(30, -10)
    expect(offset(el)).toBe('30px -10px')
    expect(track.offset).toEqual({ x: 30, y: -10 })
    expect(track.releasing).toBe(false)
    expect(el.hasAttribute('style')).toBe(false)
    // Replace mode, so the compositor can run the release.
    const effect = el.getAnimations()[0]?.effect
    expect(effect).toBeInstanceOf(KeyframeEffect)
    if (effect instanceof KeyframeEffect) expect(effect.composite).toBe('replace')
  })

  it('springs back to rest on both axes and can be grabbed mid-flight', async () => {
    const el = box()
    const track = createTranslateTrack(el)
    track.set(120, 60)
    const arrived = track.release({ x: -1, y: 0.5 })
    expect(track.releasing).toBe(true)
    await frame()
    await frame()
    await frame()
    const grabbed = track.offset
    expect(Math.abs(grabbed.x)).toBeLessThan(120)
    track.set(grabbed.x, grabbed.y)
    expect(await arrived).toBe(false)
    const second = track.release({ x: 0, y: 0 })
    expect(await second).toBe(true)
    expect(offset(el)).toMatch(/^0px( 0px)?$|^none$/)
    track.cancel()
    expect(el.getAnimations()).toHaveLength(0)
  })

  it('never overshoots with the default spring', () => {
    const el = box()
    const track = createTranslateTrack(el)
    track.set(100, 0)
    void track.release({ x: -0.5, y: 0 })
    const effect = el.getAnimations()[0]?.effect
    const frames = effect instanceof KeyframeEffect ? effect.getKeyframes() : []
    expect(frames.length).toBeGreaterThan(2)
    const xs = frames.map((keyframe) => Number.parseFloat(String(keyframe.translate)))
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(-0.5)
    expect(xs.at(-1)).toBe(0)
  })
})
