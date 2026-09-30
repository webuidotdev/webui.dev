// Motion for scroll positions: a tween with a cubic-bezier curve (open, close, detent changes)
// and a spring that starts at the release velocity (mouse drags). The sheet moves by scrolling,
// so the platform's scroll-driven effects (backdrop, indent) follow every frame on their own.
// No library: the spring is solved analytically with Motion's perceptual mapping (DESIGN.md).

export type Easing = (progress: number) => number

/** A duration-based move. */
export interface TweenOptions {
  /** Milliseconds. */
  duration: number
  ease: Easing
}

/** A perceptual spring, as in DESIGN.md: `duration` in seconds (when it looks done) and `bounce`. */
export interface SpringConfig {
  duration: number
  bounce: number
}

export interface SpringOptions extends SpringConfig {
  /** Initial velocity in value units per millisecond, positive toward larger values. */
  velocity?: number
}

export interface Run {
  /** Resolves `true` when the value arrived (or `finish()` ended it), `false` when `stop()` interrupted it. */
  readonly done: Promise<boolean>
  stop(): void
  /** Ends the run as arrived, without applying more values: the target was reached another way. */
  finish(): void
}

/** The default spring: no bounce. */
export const SPRING_DEFAULT: SpringConfig = Object.freeze({ duration: 0.4, bounce: 0 })
/** After a flick only: a little bounce, because the gesture carried momentum. */
export const SPRING_RELEASE: SpringConfig = Object.freeze({ duration: 0.5, bounce: 0.2 })

/** `cubic-bezier(x1, y1, x2, y2)` as a function, solved like the browsers do (Newton, then bisection). */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): Easing {
  const cx = 3 * x1
  const bx = 3 * (x2 - x1) - cx
  const ax = 1 - cx - bx
  const cy = 3 * y1
  const by = 3 * (y2 - y1) - cy
  const ay = 1 - cy - by
  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t
  const slopeX = (t: number) => (3 * ax * t + 2 * bx) * t + cx
  const solveX = (x: number) => {
    let t = x
    for (let i = 0; i < 8; i++) {
      const error = sampleX(t) - x
      if (Math.abs(error) < 1e-6) return t
      const slope = slopeX(t)
      if (Math.abs(slope) < 1e-6) break
      t -= error / slope
    }
    let low = 0
    let high = 1
    t = x
    while (high - low > 1e-6) {
      const value = sampleX(t)
      if (Math.abs(value - x) < 1e-6) break
      if (x > value) low = t
      else high = t
      t = (low + high) / 2
    }
    return t
  }
  return (x) => (x <= 0 ? 0 : x >= 1 ? 1 : sampleY(solveX(x)))
}

/** Parses `cubic-bezier(a, b, c, d)`; anything else returns `undefined`. */
export function parseCubicBezier(value: string): Easing | undefined {
  const match = /cubic-bezier\(\s*([^,]+),([^,]+),([^,]+),([^)]+)\)/.exec(value)
  if (!match) return undefined
  const [x1, y1, x2, y2] = match.slice(1).map(Number)
  if ([x1, y1, x2, y2].some((number) => !Number.isFinite(number))) return undefined
  return cubicBezier(x1!, y1!, x2!, y2!)
}

/** Parses a CSS time (`500ms`, `0.5s`) into milliseconds. */
export function parseTime(value: string): number | undefined {
  const match = /^\s*(-?[\d.]+)(ms|s)\s*$/.exec(value)
  if (!match) return undefined
  const number = Number(match[1]) * (match[2] === 's' ? 1000 : 1)
  return Number.isFinite(number) && number >= 0 ? number : undefined
}

/**
 * Displacement from the target over time (ms) for a spring released at `from` with `velocity`.
 * Motion's perceptual mapping: angular frequency 2π / (duration × 1.2), damping ratio 1 − bounce.
 */
export function springCurve({ duration, bounce, velocity = 0 }: SpringOptions, from: number, to: number) {
  const omega = (2 * Math.PI) / (Math.max(duration, 0.01) * 1.2)
  const zeta = Math.min(Math.max(1 - bounce, 0.05), 1)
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
  return (ms: number) => {
    const t = ms / 1000
    return to + Math.exp(-omega * t) * (x0 + (v0 + omega * x0) * t)
  }
}

const isTween = (options: TweenOptions | SpringOptions): options is TweenOptions => 'ease' in options

/**
 * Moves a value from `from` to `to` once per frame, calling `apply` with each value and the
 * final one. The first frame already moves: the clock starts when the run starts.
 */
export function animateValue(from: number, to: number, options: TweenOptions | SpringOptions, apply: (value: number) => void): Run {
  const start = performance.now()
  let frame = 0
  let active = true
  let settle: (arrived: boolean) => void = () => {}
  const done = new Promise<boolean>((resolve) => (settle = resolve))
  const sample: (elapsed: number) => { value: number; finished: boolean } = isTween(options)
    ? (elapsed) => {
        const progress = options.duration > 0 ? Math.min(elapsed / options.duration, 1) : 1
        return { value: from + (to - from) * options.ease(progress), finished: progress >= 1 }
      }
    : (() => {
        const curve = springCurve(options, from, to)
        return (elapsed: number) => {
          const value = curve(elapsed)
          const speed = Math.abs(curve(elapsed + 1) - value)
          // At rest within half a pixel and nearly still, or after a generous cap.
          return { value, finished: (Math.abs(value - to) < 0.5 && speed < 0.05) || elapsed > 3000 }
        }
      })()
  const end = (arrived: boolean) => {
    if (!active) return
    active = false
    cancelAnimationFrame(frame)
    frame = 0
    settle(arrived)
  }
  const step = (now: number) => {
    if (!active) return
    const { value, finished } = sample(Math.max(0, now - start))
    apply(finished ? to : value)
    // `apply` may have ended the run itself.
    if (!active) return
    if (finished) {
      end(true)
      return
    }
    frame = requestAnimationFrame(step)
  }
  frame = requestAnimationFrame(step)
  return {
    done,
    stop: () => end(false),
    finish: () => end(true),
  }
}
