// Shared gesture maths. The values come from DESIGN.md and docs/plan.md §4.2: a 10 px direction
// lock, a 0.11 px/ms flick, Apple's momentum projection (d = 0.998) and rubber-banding (c = 0.55).

export interface Point {
  x: number
  y: number
}

export interface VelocitySample extends Point {
  /** Timestamp in ms, on the `performance.now()` clock (`event.timeStamp` works). */
  t: number
}

export type DragAxis = 'x' | 'y'

/** A release faster than this (px/ms) commits the gesture regardless of distance. */
export const COMMIT_VELOCITY = 0.11

/** Movement in px before a drag commits to an axis. */
export const LOCK_THRESHOLD = 10

/** Deceleration rate for momentum projection: 0.998 feels like scrolling, 0.99 is snappier. */
export const DECELERATION = 0.998

/** Rubber-band constant: how much a drag past the edge still follows the finger. */
export const RUBBERBAND = 0.55

/** How much pointer history (ms) counts toward the release velocity. */
export const VELOCITY_WINDOW = 100

const ZERO = Object.freeze({ x: 0, y: 0 })

/**
 * Velocity in px/ms over the samples of the last `window` ms before `now`.
 * A pointer that rested before release has no recent samples, so its velocity is zero.
 */
export function velocity(samples: readonly VelocitySample[], now = samples.at(-1)?.t ?? 0, window = VELOCITY_WINDOW) {
  const recent = samples.filter((sample) => sample.t >= now - window && sample.t <= now)
  const first = recent[0]
  const last = recent.at(-1)
  if (!first || !last || last.t - first.t <= 0) return { ...ZERO }
  const elapsed = last.t - first.t
  return { x: (last.x - first.x) / elapsed, y: (last.y - first.y) / elapsed }
}

/** Keeps the last ~100 ms of pointer samples and reports the release velocity in px/ms. */
export class VelocityTracker {
  readonly window: number
  #samples: VelocitySample[] = []

  constructor(window = VELOCITY_WINDOW) {
    this.window = window
  }

  add(x: number, y: number, t = performance.now()) {
    this.#samples.push({ x, y, t })
    // Keep two samples at least, so a slow final move still has a baseline.
    while (this.#samples.length > 2 && (this.#samples[0]?.t ?? t) < t - this.window) this.#samples.shift()
  }

  /** Velocity in px/ms at `now` (defaults to the latest sample). */
  velocity(now?: number) {
    return velocity(this.#samples, now ?? this.#samples.at(-1)?.t ?? 0, this.window)
  }

  reset() {
    this.#samples = []
  }
}

/**
 * Distance in px that momentum carries a release, like scroll deceleration.
 * @param pxPerSecond release velocity in px/s (px/ms × 1000)
 */
export function project(pxPerSecond: number, deceleration = DECELERATION) {
  return ((pxPerSecond / 1000) * deceleration) / (1 - deceleration)
}

/**
 * Damped offset past a boundary: the further the drag goes, the less the element follows.
 * @param offset how far past the boundary the pointer is (px)
 * @param dimension the size of the dragged surface along the axis (px)
 */
export function rubberband(offset: number, dimension: number, constant = RUBBERBAND) {
  if (!offset || dimension <= 0) return 0
  return (offset * dimension * constant) / (dimension + constant * Math.abs(offset))
}

/**
 * The inverse of `rubberband`: the pull (px) past the boundary that shows as `offset`. A drag that
 * grabs a rubber-banded element mid-release starts from the pull, not from what is on screen.
 * The band never reaches `dimension`, so an offset at or beyond it reads as nearly all of it.
 */
export function unrubberband(offset: number, dimension: number, constant = RUBBERBAND) {
  if (!offset || dimension <= 0 || constant <= 0) return 0
  const shown = Math.min(Math.abs(offset), dimension * 0.99)
  return (Math.sign(offset) * shown * dimension) / (constant * (dimension - shown))
}

/** `value` inside `[min, max]`, rubber-banded outside it instead of a hard stop. */
export function resist(value: number, min: number, max: number, dimension: number, constant = RUBBERBAND) {
  if (value < min) return min - rubberband(min - value, dimension, constant)
  if (value > max) return max + rubberband(value - max, dimension, constant)
  return value
}

/** The axis a drag commits to once it has moved `threshold` px, or `null` while it is still ambiguous. */
export function directionLock(dx: number, dy: number, threshold = LOCK_THRESHOLD) {
  if (Math.hypot(dx, dy) < threshold) return null
  return Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
}

/** True when a release (px/ms) is fast enough to count as a flick. */
export function isFlick(pxPerMs: number) {
  return Math.abs(pxPerMs) > COMMIT_VELOCITY
}

/**
 * Commit (dismiss, advance) or revert a release. Positive values point in the commit direction.
 * A flick decides by its sign, whatever the distance; a slow release decides by position.
 * @param offset how far the gesture travelled toward the commit direction (px)
 * @param pxPerMs release velocity along the same axis
 * @param threshold distance (px) past which a slow release commits
 */
export function shouldCommit(offset: number, pxPerMs: number, threshold: number) {
  if (pxPerMs > COMMIT_VELOCITY) return true
  if (pxPerMs < -COMMIT_VELOCITY) return false
  return offset >= threshold
}

/** Index of the point closest to `value`, or -1 for an empty list. */
export function nearest(points: readonly number[], value: number) {
  let index = -1
  let best = Infinity
  points.forEach((point, i) => {
    const distance = Math.abs(point - value)
    if (distance < best) {
      best = distance
      index = i
    }
  })
  return index
}

/**
 * Index of the snap point a release comes to rest at: the point nearest to where momentum
 * would carry it, not to where the pointer let go.
 * @param pxPerMs release velocity, positive in the direction `position` grows
 */
export function restingIndex(points: readonly number[], position: number, pxPerMs: number, deceleration = DECELERATION) {
  return nearest(points, position + project(pxPerMs * 1000, deceleration))
}
