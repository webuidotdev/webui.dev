// Springs without Motion: DESIGN.md's perceptual springs, their physics, and a settle loop that
// moves any value (a scroll position, a progress) along one of them once a frame. Elements import
// this eagerly; `createScrub` (scrub.ts) builds its `linear()` easings from the same physics.

/** A spring in the designer terms used by DESIGN.md: perceived duration (s) and bounce (0–1). */
export interface SpringConfig {
  duration?: number
  bounce?: number
}

/** The default spring: `{ duration: 0.4, bounce: 0 }`. */
export const SPRING_DEFAULT = Object.freeze({ duration: 0.4, bounce: 0 })

/** The release spring, only after momentum (a flick): `{ duration: 0.5, bounce: 0.2 }`. */
export const SPRING_RELEASE = Object.freeze({ duration: 0.5, bounce: 0.2 })

/**
 * Motion's perceptual (visual duration) spring as physics: angular frequency 2π / (duration × 1.2)
 * and damping ratio 1 − bounce, for a unit mass. A release velocity carries over into it.
 */
export function physics({ duration = SPRING_DEFAULT.duration, bounce = SPRING_DEFAULT.bounce }: SpringConfig = {}) {
  const root = (2 * Math.PI) / (Math.max(duration, 0.01) * 1.2)
  const stiffness = root * root
  const damping = 2 * Math.min(Math.max(1 - bounce, 0.05), 1) * Math.sqrt(stiffness)
  return { stiffness, damping, mass: 1 }
}

/**
 * The closed-form spring from `from` to `to` that starts at `velocity` (units per ms, positive
 * toward larger values). Returns the value at a time (ms) since the start.
 */
export function springCurve(from: number, to: number, velocity = 0, config: SpringConfig = SPRING_DEFAULT) {
  const { stiffness, damping } = physics(config)
  const omega = Math.sqrt(stiffness)
  const zeta = damping / (2 * omega)
  const x0 = from - to
  const v0 = velocity * 1000
  if (zeta < 1) {
    const damped = omega * Math.sqrt(1 - zeta * zeta)
    const b = (v0 + zeta * omega * x0) / damped
    return (ms: number) => {
      const t = ms / 1000
      return to + Math.exp(-zeta * omega * t) * (x0 * Math.cos(damped * t) + b * Math.sin(damped * t))
    }
  }
  const c2 = v0 + omega * x0
  return (ms: number) => {
    const t = ms / 1000
    return to + Math.exp(-omega * t) * (x0 + c2 * t)
  }
}

/** One frame at 60 Hz (ms). */
const FRAME = 1000 / 60

export interface SettleOptions {
  /** Start velocity in units per ms, positive toward larger values. Default 0. */
  velocity?: number
  /** Default `SPRING_DEFAULT`; pass `SPRING_RELEASE` only after a flick. */
  spring?: SpringConfig
  /** Distance from the target that counts as arrived. Default 0.5 (half a pixel). */
  restDelta?: number
  /** Speed (units per ms) below which a value near the target counts as still. Default 0.05. */
  restSpeed?: number
  /** Longest run (ms), in case a spring never comes to rest. Default 3000. */
  limit?: number
}

/** A value moving along a spring. */
export interface Settle {
  /** Resolves `true` when the value arrived (or `finish()` ended it), `false` when `stop()` interrupted it. */
  readonly done: Promise<boolean>
  /** The value on screen right now. */
  readonly value: number
  /** Stops where it is. */
  stop(): void
  /** Ends the run as arrived without applying more values: the target was reached another way. */
  finish(): void
}

/**
 * Moves a value from `from` to `to` on a spring that starts at `options.velocity`, calling
 * `apply` once a frame and with `to` at the end. The first frame already moves. Nothing checks
 * reduced motion here: callers pass velocity 0 (the gentler default spring) under `reduce`.
 */
// explicit: the `Settle` interface carries the documented API
export function settleSpring(from: number, to: number, options: SettleOptions, apply: (value: number) => void): Settle {
  const { velocity = 0, spring = SPRING_DEFAULT, restDelta = 0.5, restSpeed = 0.05, limit = 3000 } = options
  const curve = springCurve(from, to, velocity, spring)
  /** The clock starts a frame before the first one, so the first frame already moves. */
  let start = Number.NaN
  let value = from
  let frame = 0
  let active = true
  let settle: (arrived: boolean) => void = () => {}
  const done = new Promise<boolean>((resolve) => (settle = resolve))

  const end = (arrived: boolean) => {
    if (!active) return
    active = false
    cancelAnimationFrame(frame)
    frame = 0
    settle(arrived)
  }

  const step = (now: number) => {
    if (!active) return
    if (Number.isNaN(start)) start = now - FRAME
    const elapsed = Math.max(0, now - start)
    const next = curve(elapsed)
    const speed = Math.abs(curve(elapsed + 1) - next)
    const finished = (Math.abs(next - to) < restDelta && speed < restSpeed) || elapsed > limit
    value = finished ? to : next
    apply(value)
    // `apply` may have ended the run itself.
    if (!active) return
    if (finished) end(true)
    else frame = requestAnimationFrame(step)
  }

  if (Math.abs(to - from) < restDelta && Math.abs(velocity) < restSpeed) {
    value = to
    apply(to)
    active = false
    settle(true)
  } else {
    frame = requestAnimationFrame(step)
  }

  return {
    done,
    get value() {
      return value
    },
    stop: () => end(false),
    finish: () => end(true),
  }
}
