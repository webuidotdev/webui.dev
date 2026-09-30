// Floating-card motion, loaded when the card first floats: the 2-D drag track of `@ui/core`
// (`createTranslateTrack`: one replace-mode Web Animation on the host's `translate` that holds the
// card under the pointer without a style write, then plays the release as two independent springs,
// one per axis, each starting at the finger's velocity). A page that never floats its player
// doesn't load it.
import { createTranslateTrack, isFlick, resist, SPRING_DEFAULT, SPRING_RELEASE, type Point } from '@ui/core'

export { resist }

export interface Track {
  /** The offset from the corner on screen right now (px), a release in flight included. */
  readonly offset: Point
  /** Whether a release is playing. */
  readonly releasing: boolean
  /** Holds the card at this offset from its corner. Interrupts a release. */
  set(x: number, y: number): void
  /**
   * Springs back onto the corner from the current offset, starting at `velocity` (px/ms). Bounce
   * only after a flick; under reduced motion the default spring, from rest (DESIGN.md).
   * Resolves `true` when it arrives, `false` when `set()` or `cancel()` interrupts it.
   */
  release(velocity: Point): Promise<boolean>
  /** Removes the animation: the card sits in its corner again. */
  cancel(): void
}

export function createTrack(element: Element): Track {
  const track = createTranslateTrack(element)
  return {
    get offset() {
      return track.offset
    },
    get releasing() {
      return track.releasing
    },
    set: (x, y) => track.set(x, y),
    release: (velocity) => track.release(velocity, { spring: isFlick(Math.hypot(velocity.x, velocity.y)) ? SPRING_RELEASE : SPRING_DEFAULT }),
    cancel: () => track.cancel(),
  }
}
