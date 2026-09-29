import { calcGeneratorDuration, generateLinearEasing, spring } from 'motion'

// A drag scrubs a paused Web Animation instead of writing styles every frame: the element's
// own `style` is never touched, and the release plays on the compositor for transform/opacity.

/** A spring in the designer terms used by DESIGN.md: perceived duration (s) and bounce (0–1). */
export interface SpringConfig {
  duration?: number
  bounce?: number
}

/** The default spring: `{ duration: 0.4, bounce: 0 }`. */
export const SPRING_DEFAULT = Object.freeze({ duration: 0.4, bounce: 0 })

/** The release spring, only after momentum (a flick): `{ duration: 0.5, bounce: 0.2 }`. */
export const SPRING_RELEASE = Object.freeze({ duration: 0.5, bounce: 0.2 })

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
   * so there is no seam between the drag and the animation. Instant under reduced motion.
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

/** Motion's perceptual (visualDuration) spring as physics, so the release velocity is inherited. */
function physics({ duration = 0.4, bounce = 0 }: SpringConfig) {
  const root = (2 * Math.PI) / (Math.max(duration, 0.01) * 1.2)
  const stiffness = root * root
  const damping = 2 * Math.min(Math.max(1 - bounce, 0.05), 1) * Math.sqrt(stiffness)
  return { stiffness, damping, mass: 1 }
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

  const release = ({ to, velocity = 0, spring: config = SPRING_DEFAULT }: ReleaseOptions) => {
    interrupt()
    const from = read()
    const target = clampProgress(to)
    if (reducedMotion() || (Math.abs(target - from) < 0.0005 && !velocity)) {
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
