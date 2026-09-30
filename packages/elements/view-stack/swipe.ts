// Swipe-back mechanics, loaded on the first touch in the edge zone: paused Web Animations on
// the two views and the scrim follow the finger (createScrub), so no style is written per frame,
// and the release plays a spring that starts at the finger's velocity. This module pulls in the
// spring maths (the shared motion chunk), which a page that never swipes back doesn't pay for.
import { createScrub, SPRING_DEFAULT } from '@ui/core'

export interface SwipeTracks {
  /** Progress on screen right now, a release in flight included (0 = at rest, 1 = gone). */
  readonly value: number
  progress(value: number): void
  /** Settles at `to` with a spring that starts at `velocity` (progress per second). */
  release(to: number, velocity: number): Promise<boolean>
  /** Removes the animations: the views show their CSS state again. */
  cancel(): void
}

/**
 * The current view slides toward the inline end by its own width; the previous one comes from
 * `parallax` of its width toward the start (iOS's navigation parallax); the scrim fades out.
 * `sign` is +1 in left-to-right text and -1 in right-to-left text.
 */
export function tracks(current: Element, previous: Element, scrim: Element | null, sign: 1 | -1, parallax: number): SwipeTracks {
  const scrubs = [
    createScrub(current, [{ translate: '0px 0px' }, { translate: `${sign * 100}% 0px` }]),
    createScrub(previous, [{ translate: `${-sign * parallax * 100}% 0px` }, { translate: '0px 0px' }]),
    ...(scrim ? [createScrub(scrim, [{ opacity: 1 }, { opacity: 0 }])] : []),
  ]
  const [lead] = scrubs
  return {
    get value() {
      return lead!.value
    },
    progress(value) {
      for (const scrub of scrubs) scrub.progress(value)
    },
    // Bounce 0: a navigation has no momentum to show, and an overshoot past the start would
    // open a gap at the far edge.
    release(to, velocity) {
      return Promise.all(scrubs.map((scrub) => scrub.release({ to, velocity, spring: SPRING_DEFAULT }))).then((arrived) => arrived.every(Boolean))
    },
    cancel() {
      for (const scrub of scrubs) scrub.cancel()
    },
  }
}
