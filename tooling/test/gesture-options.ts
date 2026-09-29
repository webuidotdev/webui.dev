// Options shared by the browser-side gesture helpers (gestures.ts) and the
// server-side Playwright commands that perform them (commands.ts).

/** A point in CSS pixels from the target's top-left corner. */
export interface Point {
  x: number
  y: number
}

export interface DragOptions {
  /** Horizontal travel in CSS pixels. */
  dx?: number
  /** Vertical travel in CSS pixels. */
  dy?: number
  /** Number of pointermove events between press and release. Default 10. */
  steps?: number
  /** Total travel time in ms. Default 0: moves are dispatched back to back (a fast flick). */
  duration?: number
  /** Where the pointer goes down. Default: the target's center. */
  at?: Point
  /** Time in ms between press and the first move, e.g. to cross a long-press threshold. */
  hold?: number
  /** Time in ms between the last move and release. A pause kills release velocity. */
  settle?: number
}

export type SwipeOptions = Omit<DragOptions, 'hold'>

export interface WheelOptions {
  dx?: number
  dy?: number
  /** Number of wheel events the delta is split into. Default 1. */
  steps?: number
  /** Where the pointer rests while wheeling. Default: the target's center. */
  at?: Point
}

export interface LongPressOptions {
  /** Press time in ms. Default 600. */
  duration?: number
  at?: Point
  /** `touch` uses real touch input on Chromium and falls back to the mouse elsewhere. */
  pointer?: 'mouse' | 'touch'
}

/** The input a gesture actually used: real touch (Chromium) or the mouse fallback. */
export type GestureInput = 'touch' | 'mouse'
