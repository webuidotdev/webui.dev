import { calcGeneratorDuration, generateLinearEasing, spring } from 'motion'
import { physics, springCurve, SPRING_DEFAULT, SPRING_RELEASE, type SpringConfig } from './springs'

// A drag scrubs a paused Web Animation instead of writing styles every frame: the element's
// own `style` is never touched, and the release plays on the compositor for transform/opacity.

// The spring values live in a module without Motion (springs.ts); these re-exports keep the
// imports that name this module working.
export { physics, SPRING_DEFAULT, SPRING_RELEASE, type SpringConfig }

export interface ScrubOptions {
  /** Animate a pseudo-element of the target, for example `::before`. */
  pseudoElement?: string
  composite?: CompositeOperation
}

export interface ReleaseOptions {
  /** Progress to settle at, from 0 to 1. */
  to: number
  /**
   * Release velocity in progress per second, in the direction progress grows.
   * From a drag: `pxPerMs * 1000 / travelPx`.
   */
  velocity?: number
  /** Defaults to `SPRING_DEFAULT`; pass `SPRING_RELEASE` after a flick. */
  spring?: SpringConfig
}

export interface Scrub {
  /** The paused animation that is being scrubbed. */
  readonly animation: Animation
  /** The progress on screen right now, including a release in flight. Read it when a drag grabs the element again. */
  readonly value: number
  /** Jumps to `value` (0–1) and holds it. Interrupts a release. */
  progress(value: number): void
  /**
   * Plays from the current progress to `to` with a spring that starts at the release velocity,
   * so there is no seam between the drag and the animation. Under reduced motion it plays the
   * default spring from rest (no throw, no bounce): gentler, not a jump (DESIGN.md).
   * Resolves `true` when it arrives, `false` when a new scrub or `cancel()` interrupts it.
   */
  release(options: ReleaseOptions): Promise<boolean>
  /** Removes the animation, so the element shows its CSS state again. */
  cancel(): void
}

/** Effect time (ms) that maps to progress 0–1 while scrubbing. */
const RANGE = 1000
/** Resolution of the generated `linear()` easing (ms per point). */
const RESOLUTION = 10

const clampProgress = (value: number) => Math.min(Math.max(Number.isFinite(value) ? value : 0, 0), 1)

function reducedMotion() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Duration and a `linear()` easing whose outputs are absolute progress values from `from` to `to`. */
function releaseTiming(from: number, to: number, velocity: number, config: SpringConfig) {
  const generator = spring({
    keyframes: [from, to],
    velocity,
    ...physics(config),
    restDelta: 0.001,
    restSpeed: 0.01,
  })
  const measured = calcGeneratorDuration(generator, RESOLUTION)
  const duration = Number.isFinite(measured) ? Math.max(measured, RESOLUTION * 2) : (config.duration ?? 0.4) * 1000
  const easing = generateLinearEasing((t) => generator.next(t * duration).value, duration, RESOLUTION)
  return { duration, easing }
}

/**
 * Creates a paused animation of `keyframes` on `element` whose progress follows a gesture.
 * Keyframe 0 is the resting state and the last keyframe the committed one.
 */
// explicit: the `Scrub` interface carries the documented API (and hides internals)
export function createScrub(element: Element, keyframes: Keyframe[] | PropertyIndexedKeyframes, options: ScrubOptions = {}): Scrub {
  const animation = element.animate(keyframes, { ...options, duration: RANGE, easing: 'linear', fill: 'both' })
  animation.pause()
  animation.currentTime = 0

  let settle: ((arrived: boolean) => void) | undefined
  let releaseTimingActive = false

  const interrupt = () => {
    const done = settle
    settle = undefined
    done?.(false)
  }

  const restoreScrubTiming = () => {
    if (!releaseTimingActive) return
    releaseTimingActive = false
    animation.effect?.updateTiming({ duration: RANGE, easing: 'linear' })
  }

  const read = () => {
    const progress = animation.effect?.getComputedTiming().progress
    return typeof progress === 'number' ? progress : Number(animation.currentTime ?? 0) / RANGE
  }

  const progress = (value: number) => {
    interrupt()
    restoreScrubTiming()
    animation.pause()
    animation.currentTime = clampProgress(value) * RANGE
  }

  const release = ({ to, velocity: speed = 0, spring: requested = SPRING_DEFAULT }: ReleaseOptions) => {
    interrupt()
    const from = read()
    const target = clampProgress(to)
    // Reduced motion: the default spring, from rest (DESIGN.md: the release spring becomes the default one).
    const reduce = reducedMotion()
    const velocity = reduce ? 0 : speed
    const config = reduce ? SPRING_DEFAULT : requested
    if (Math.abs(target - from) < 0.0005 && !velocity) {
      progress(target)
      return Promise.resolve(true)
    }
    const { duration, easing } = releaseTiming(from, target, velocity, config)
    animation.pause()
    animation.effect?.updateTiming({ duration, easing })
    releaseTimingActive = true
    // With the new easing, local time 0 maps to `from`: the handoff has no jump.
    animation.currentTime = 0
    animation.play()
    return new Promise<boolean>((resolve) => {
      settle = resolve
      const finish = (arrived: boolean) => {
        if (settle !== resolve) return
        settle = undefined
        resolve(arrived)
      }
      animation.finished.then(
        () => finish(true),
        () => finish(false),
      )
    })
  }

  const cancel = () => {
    interrupt()
    animation.cancel()
    restoreScrubTiming()
  }

  return {
    animation,
    get value() {
      return read()
    },
    progress,
    release,
    cancel,
  }
}

/* ------------------------------------------------------------------ 2-D track */

/** Sampling step of a translate track's release (ms): one keyframe per step, played linearly. */
const TRACK_STEP = 10
/** Longest release (ms), in case a spring never comes to rest. */
const TRACK_LIMIT = 2000

interface Point2 {
  x: number
  y: number
}

/** Positions every TRACK_STEP ms of a spring from `from` to 0 that starts at `velocity` (px/ms). */
function trackSamples(from: number, velocity: number, config: SpringConfig) {
  const curve = springCurve(from, 0, velocity, config)
  const values: number[] = []
  for (let t = 0; t <= TRACK_LIMIT; t += TRACK_STEP) {
    const value = curve(t)
    const still = Math.abs(value) < 0.5 && Math.abs(curve(t + 1) - value) < 0.01
    values.push(still ? 0 : value)
    if (still) break
  }
  if (values.at(-1) !== 0) values.push(0)
  return values
}

export interface TranslateTrack {
  /** The offset from the resting place on screen right now (px), a release in flight included. */
  readonly offset: Point2
  /** Whether a release is playing. */
  readonly releasing: boolean
  /** Holds the element at this offset (px) from where it rests. Interrupts a release. */
  set(x: number, y: number): void
  /**
   * Springs back to the resting place from the current offset, one spring per axis, each starting
   * at its share of `velocity` (px/ms). The release spring only after a flick; under reduced
   * motion the default spring, from rest (DESIGN.md). Resolves `true` when it arrives, `false`
   * when `set()` or `cancel()` interrupts it.
   */
  release(velocity: Point2, options?: { spring?: SpringConfig }): Promise<boolean>
  /** Removes the animation: the element shows its CSS state again. */
  cancel(): void
}

/**
 * A 2-D drag track: one Web Animation on the element's `translate`, in replace mode (so Chromium
 * runs the release on the compositor), holds it under the pointer without a style write, then
 * plays the release as sampled keyframes of two independent springs.
 */
// explicit: the `TranslateTrack` interface carries the documented API
export function createTranslateTrack(element: Element): TranslateTrack {
  const at = (x: number, y: number) => ({ translate: `${x}px ${y}px` })
  const animation = element.animate([at(0, 0), at(0, 0)], { duration: 1000, easing: 'linear', fill: 'both' })
  // explicit: `element.animate()` always creates a KeyframeEffect
  const effect = animation.effect as KeyframeEffect
  animation.pause()
  animation.currentTime = 0
  let held: Point2 = { x: 0, y: 0 }
  /** The release in flight: its sampled positions per axis. */
  let flight: { xs: number[]; ys: number[] } | undefined
  let settle: ((arrived: boolean) => void) | undefined

  const interrupt = () => {
    const done = settle
    settle = undefined
    flight = undefined
    done?.(false)
  }

  /** Where the release has got to: the samples at the animation's current time. */
  const inFlight = ({ xs, ys }: { xs: number[]; ys: number[] }): Point2 => {
    const position = Number(animation.currentTime ?? 0) / TRACK_STEP
    const pick = (values: number[]) => {
      const index = Math.min(Math.floor(position), values.length - 1)
      const here = values[index] ?? 0
      const next = values[Math.min(index + 1, values.length - 1)] ?? here
      return here + (next - here) * Math.min(Math.max(position - index, 0), 1)
    }
    return { x: pick(xs), y: pick(ys) }
  }

  return {
    get offset() {
      return flight ? inFlight(flight) : { ...held }
    },
    get releasing() {
      return !!flight
    },
    set(x, y) {
      interrupt()
      held = { x, y }
      animation.pause()
      effect.setKeyframes([at(x, y), at(x, y)])
      animation.currentTime = 0
    },
    release(velocity, options = {}) {
      const from = flight ? inFlight(flight) : held
      interrupt()
      const reduce = reducedMotion()
      const config = reduce ? SPRING_DEFAULT : (options.spring ?? SPRING_DEFAULT)
      const xs = trackSamples(from.x, reduce ? 0 : velocity.x, config)
      const ys = trackSamples(from.y, reduce ? 0 : velocity.y, config)
      const count = Math.max(xs.length, ys.length, 2)
      const frames = Array.from({ length: count }, (_, index) => at(xs[index] ?? 0, ys[index] ?? 0))
      held = { x: 0, y: 0 }
      flight = { xs, ys }
      animation.pause()
      effect.setKeyframes(frames)
      effect.updateTiming({ duration: (count - 1) * TRACK_STEP, easing: 'linear' })
      animation.currentTime = 0
      animation.play()
      return new Promise<boolean>((resolve) => {
        settle = resolve
        animation.finished.then(
          () => {
            if (settle !== resolve) return
            settle = undefined
            flight = undefined
            resolve(true)
          },
          () => {
            if (settle === resolve) interrupt()
          },
        )
      })
    },
    cancel() {
      interrupt()
      held = { x: 0, y: 0 }
      animation.cancel()
    },
  }
}
