// Placement without CSS anchor positioning (older engines): the hint goes above or below its
// trigger, centered on it and kept inside the viewport, once per opening. Loaded only where
// `position-area` is missing, so current engines never download it.

/** A CSS length in pixels; bare numbers are pixels. */
function pixels(length: string, element: Element) {
  const value = Number.parseFloat(length) || 0
  if (length.endsWith('rem')) return value * Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
  if (length.endsWith('em')) return value * Number.parseFloat(getComputedStyle(element).fontSize)
  return value
}

export interface FallbackPosition {
  /** The `inset` shorthand that puts the hint in place. */
  readonly inset: string
  readonly side: 'top' | 'bottom'
  /** Where the trigger's center meets the edge that faces it, for `--transform-origin`. */
  readonly origin: string
}

/** Where `hint` goes next to `trigger`: `placement` decides the preferred side, `offset` the gap. */
export function fallbackPosition(hint: HTMLElement, trigger: Element, placement: string, offset: string): FallbackPosition {
  const box = trigger.getBoundingClientRect()
  const width = hint.offsetWidth
  const height = hint.offsetHeight
  const gap = pixels(offset, hint)
  const viewport = document.documentElement
  const fitsAbove = box.top - gap - height >= 0
  const fitsBelow = box.bottom + gap + height <= viewport.clientHeight
  const below = /block-end|bottom/.test(placement) ? fitsBelow || !fitsAbove : !fitsAbove && fitsBelow
  const top = below ? box.bottom + gap : box.top - gap - height
  const left = Math.min(Math.max(box.left + box.width / 2 - width / 2, 8), Math.max(8, viewport.clientWidth - width - 8))
  const center = Math.round(Math.min(Math.max(box.left + box.width / 2 - left, 0), width))
  return {
    inset: `${Math.round(top)}px auto auto ${Math.round(left)}px`,
    side: below ? 'bottom' : 'top',
    origin: `${center}px ${below ? 'top' : 'bottom'}`,
  }
}
