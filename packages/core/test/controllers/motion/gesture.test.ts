import { describe, expect, it } from 'vitest'
import {
  COMMIT_VELOCITY,
  VelocityTracker,
  directionLock,
  isFlick,
  nearest,
  project,
  resist,
  restingIndex,
  rubberband,
  shouldCommit,
  unrubberband,
  velocity,
} from '../../../src/controllers/gesture'

describe('project', () => {
  it('uses Apple’s projection: (v / 1000) · d / (1 − d)', () => {
    expect(project(1000)).toBeCloseTo(499, 5)
    expect(project(-2000)).toBeCloseTo(-998, 5)
    expect(project(1000, 0.99)).toBeCloseTo(99, 5)
    expect(project(0)).toBe(0)
  })
})

describe('unrubberband', () => {
  it('inverts rubberband for the same dimension and constant', () => {
    for (const pull of [-300, -40, 0.5, 12, 150, 900]) {
      expect(unrubberband(rubberband(pull, 400), 400)).toBeCloseTo(pull, 6)
      expect(unrubberband(rubberband(pull, 24, 0.3), 24, 0.3)).toBeCloseTo(pull, 6)
    }
  })

  it('stays finite at and beyond the dimension, and is zero without a band', () => {
    expect(Number.isFinite(unrubberband(400, 400))).toBe(true)
    expect(unrubberband(500, 400)).toBeCloseTo(unrubberband(400, 400), 8)
    expect(unrubberband(-500, 400)).toBeCloseTo(-unrubberband(400, 400), 8)
    expect(unrubberband(0, 400)).toBe(0)
    expect(unrubberband(10, 0)).toBe(0)
  })
})

describe('rubberband', () => {
  it('matches o · dim · c / (dim + c · |o|)', () => {
    expect(rubberband(100, 400)).toBeCloseTo((100 * 400 * 0.55) / (400 + 0.55 * 100), 8)
    expect(rubberband(-100, 400)).toBeCloseTo(-rubberband(100, 400), 8)
  })

  it('always follows less than the pointer and never passes the dimension', () => {
    let previous = 0
    for (const offset of [1, 10, 100, 1000, 100_000]) {
      const result = rubberband(offset, 300)
      expect(result).toBeLessThan(offset)
      expect(result).toBeLessThan(300)
      // Still moving further, just less and less.
      expect(result).toBeGreaterThan(previous)
      previous = result
    }
  })

  it('is zero without an offset or a dimension', () => {
    expect(rubberband(0, 300)).toBe(0)
    expect(rubberband(50, 0)).toBe(0)
  })

  it('resists only outside the range', () => {
    expect(resist(50, 0, 100, 300)).toBe(50)
    expect(resist(-40, 0, 100, 300)).toBeCloseTo(-rubberband(40, 300), 8)
    expect(resist(140, 0, 100, 300)).toBeCloseTo(100 + rubberband(40, 300), 8)
  })
})

describe('directionLock', () => {
  it('waits for 10 px of travel, then locks to the dominant axis', () => {
    expect(directionLock(3, 4)).toBeNull()
    expect(directionLock(7, 7)).toBeNull()
    expect(directionLock(12, 3)).toBe('x')
    expect(directionLock(-2, -15)).toBe('y')
    expect(directionLock(4, 0, 3)).toBe('x')
  })
})

describe('commit rules', () => {
  it('treats anything faster than 0.11 px/ms as a flick', () => {
    expect(COMMIT_VELOCITY).toBe(0.11)
    expect(isFlick(0.12)).toBe(true)
    expect(isFlick(-0.2)).toBe(true)
    expect(isFlick(0.1)).toBe(false)
  })

  it('lets a flick decide by its sign, and a slow release by distance', () => {
    expect(shouldCommit(5, 0.5, 100)).toBe(true)
    expect(shouldCommit(150, -0.5, 100)).toBe(false)
    expect(shouldCommit(150, 0.05, 100)).toBe(true)
    expect(shouldCommit(40, -0.05, 100)).toBe(false)
  })

  it('picks the snap point nearest to where momentum carries the release', () => {
    const points = [0, 300, 600]
    expect(nearest(points, 140)).toBe(0)
    expect(nearest(points, 160)).toBe(1)
    expect(nearest([], 10)).toBe(-1)
    // 0.5 px/ms projects ~250 px: from 100 px the release rests at 350 → 300.
    expect(restingIndex(points, 100, 0.5)).toBe(1)
    expect(restingIndex(points, 100, 0)).toBe(0)
    expect(restingIndex(points, 500, -1)).toBe(0)
  })
})

describe('velocity', () => {
  it('measures px/ms across the last 100 ms', () => {
    const samples = [
      { x: 0, y: 0, t: 0 },
      { x: 10, y: 0, t: 50 },
      { x: 20, y: -5, t: 150 },
      { x: 40, y: -15, t: 200 },
    ]
    // Only t = 150 and t = 200 fall inside the window at t = 200.
    expect(velocity(samples)).toEqual({ x: 0.4, y: -0.2 })
  })

  it('is zero when the pointer rested before release', () => {
    const tracker = new VelocityTracker()
    tracker.add(0, 0, 1000)
    tracker.add(50, 0, 1040)
    expect(tracker.velocity(1040).x).toBeCloseTo(1.25, 8)
    expect(tracker.velocity(1300)).toEqual({ x: 0, y: 0 })
  })

  it('keeps a baseline for a single late move and forgets on reset', () => {
    const tracker = new VelocityTracker()
    tracker.add(0, 0, 0)
    tracker.add(30, 0, 60)
    tracker.add(60, 0, 400)
    // The window at t = 400 holds one sample: no velocity rather than a jump.
    expect(tracker.velocity(400)).toEqual({ x: 0, y: 0 })
    tracker.add(90, 0, 420)
    expect(tracker.velocity(420).x).toBeCloseTo(1.5, 8)
    tracker.reset()
    expect(tracker.velocity()).toEqual({ x: 0, y: 0 })
  })
})
