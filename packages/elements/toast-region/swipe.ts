// Swipe-to-dismiss mechanics, loaded on first use: a paused Web Animation on the toast's
// `translate` and `opacity` follows the pointer (createScrub), so no style is written per frame,
// and the release plays a spring that starts at the finger's velocity. This module pulls in the
// spring maths (the shared motion chunk), which a page that never swipes doesn't pay for.
import { createScrub, SPRING_DEFAULT, unrubberband, type Scrub } from '@ui/core'

/** Read at call time (a local check: the shared helper's chunk would weigh more than it). */
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** How far (px) a toast gives when dragged away from its dismiss direction: a rubber band. */
export const RESISTANCE = 24

export interface SwipeTrack {
  scrub: Scrub
  axis: 'x' | 'y'
  sign: -1 | 0 | 1
  /** Progress where the toast rests. Below it the toast is pulled against the dismiss direction. */
  rest: number
  /** Distance (px) from resting to gone. */
  travel: number
}

/**
 * Keyframes along one axis. `sign` is the dismiss direction on that axis (+1 right or down, -1 left
 * or up); 0 means no dismissal on the axis, so the toast only rubber-bands both ways. Under reduced
 * motion the toast doesn't fade as it goes: the skin's opacity exit takes over after the release.
 */
export function track(element: Element, axis: 'x' | 'y', sign: -1 | 0 | 1, size: number): SwipeTrack {
  const at = (px: number) => (axis === 'x' ? `${px}px 0px` : `0px ${px}px`)
  if (sign === 0) {
    const scrub = createScrub(element, [
      { translate: at(-RESISTANCE), offset: 0 },
      { translate: at(0), offset: 0.5 },
      { translate: at(RESISTANCE), offset: 1 },
    ])
    return { scrub, axis, sign, rest: 0.5, travel: RESISTANCE }
  }
  // Out past its own size, fading over the second half, so a slow drag still reads as "going".
  const travel = Math.max(size, 1) * 1.1
  const rest = RESISTANCE / (RESISTANCE + travel)
  const fade = !reducedMotion()
  const opacity = (value: number) => (fade ? { opacity: value } : {})
  const scrub = createScrub(element, [
    { translate: at(-RESISTANCE * sign), ...opacity(1), offset: 0 },
    { translate: at(0), ...opacity(1), offset: rest },
    ...(fade ? [{ opacity: 1, offset: rest + (1 - rest) * 0.4 }] : []),
    { translate: at(travel * sign), ...opacity(0), offset: 1 },
  ])
  return { scrub, axis, sign, rest, travel }
}

/** The inverse of the rubber band: the pull (px) that gives `give` (0–1 of RESISTANCE). */
const unband = (give: number) => unrubberband(give * RESISTANCE, RESISTANCE)

/**
 * Where a toast is along its dismiss direction (px, negative against it) at scrub progress `value`:
 * a drag that grabs a toast mid-release starts from where it is on screen.
 */
export function travelled({ sign, rest, travel }: SwipeTrack, value: number) {
  if (sign === 0) return Math.sign(value - rest) * unband(Math.abs(value - rest) / rest)
  if (value >= rest) return ((value - rest) / (1 - rest)) * travel
  return -unband(1 - value / rest)
}

export { SPRING_DEFAULT }
