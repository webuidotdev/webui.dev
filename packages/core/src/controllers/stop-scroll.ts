// Stopping a smooth scroll where it is. An instant scroll cancels a smooth one in every engine,
// but Firefox skips an instant scroll to the position the scroller is already at, so the smooth
// scroll carries on. Moving one pixel inward and back is a real scroll everywhere.

/** One step inward from `here`, inside `[min, max]`. */
function inward(here: number, min: number, max: number) {
  if (here - 1 >= min) return here - 1
  return Math.min(here + 1, max)
}

/**
 * Stops a smooth scroll (a `scrollTo({ behavior: 'smooth' })`, `scroll-behavior: smooth`, a
 * snap) in flight, on both axes, and leaves the scroller where it is. Right-to-left inline
 * scrolling (0 down to −max) is handled.
 */
export function stopScroll(el: Element) {
  const left = el.scrollLeft
  const top = el.scrollTop
  const maxX = Math.max(el.scrollWidth - el.clientWidth, 0)
  const maxY = Math.max(el.scrollHeight - el.clientHeight, 0)
  const rtl = getComputedStyle(el).direction === 'rtl'
  const x = rtl ? inward(left, -maxX, 0) : inward(left, 0, maxX)
  const y = inward(top, 0, maxY)
  el.scrollTo({ left: x, top: y, behavior: 'instant' })
  el.scrollTo({ left, top, behavior: 'instant' })
}
