// Who scrubs an animation. Where scroll-driven animations are missing, several controllers can
// find the same zero-duration CSS animation (a `scroll-scene` inside a `scroll-carousel` slide,
// a `useScrollScrub` on a subtree): each would pause it and set its time from its own scroll
// progress, and the animation would flicker between them. The first claim wins; the others
// leave it alone until the holder releases it.

interface Claim {
  owner: object
  release: (() => void) | undefined
}

const claims = new WeakMap<Animation, Claim>()

/**
 * Claims `animation` for `owner`. True when `owner` holds it now (a new claim, or one it already
 * had), false when another owner does. `release` runs when the claim ends (`releaseScrub`), so the
 * holder can give the animation back its timeline, duration and play state.
 */
export function claimScrub(animation: Animation, owner: object, release?: () => void) {
  const held = claims.get(animation)
  if (held && held.owner !== owner) return false
  if (held) {
    if (release) held.release = release
    return true
  }
  claims.set(animation, { owner, release })
  return true
}

/** Ends `owner`'s claim on `animation` and runs its release hook. Does nothing for another owner's claim. */
export function releaseScrub(animation: Animation, owner: object) {
  const held = claims.get(animation)
  if (!held || held.owner !== owner) return
  claims.delete(animation)
  held.release?.()
}

/** The owner that scrubs `animation`, if any. */
export function scrubOwner(animation: Animation) {
  return claims.get(animation)?.owner
}
