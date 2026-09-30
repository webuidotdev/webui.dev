// Feature checks for scroll-driven animations, in a module that imports nothing: elements read
// them at setup without pulling in Motion (which the `useScrollScrub` fallback runs on).

/** Scroll-driven animations with ranges; partial implementations lack `animation-range`. */
export function supportsScrollTimelines() {
  return typeof CSS !== 'undefined' && CSS.supports('(animation-timeline: view()) and (animation-range: entry)')
}
