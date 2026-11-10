// The sheet presentation's gestures, a lazy chunk of <pop-over>: the snap engine, the mouse drag
// and the release spring load only when a popover is first shown as a sheet (`adaptive`, or no
// anchor positioning on a narrow screen). The component runs `useSheet` inside its own effect
// scope once the chunk arrives, so everything here stops with the component.
import { onScopeDispose, type Ref } from '@ui/core'
import { spring } from 'motion'
import { isFlick, modality, SPRING_DEFAULT, usePointerDrag, useSnapEngine } from '@ui/core'

export interface SheetOptions {
  /** The closed position: the track above the panel (scroll offset 0). */
  track: HTMLElement
  /** The slot holding the panel: the open position. */
  slot: HTMLSlotElement
  /** Settled at the open detent: the snap engine and the mouse drag only run from then on. */
  ready: Readonly<Ref<boolean>>
  reduced: Readonly<Ref<boolean>>
  /** Toggles a host state (`dragging`). */
  state: (name: string, on?: boolean) => boolean
  /** Closes the popover. */
  hide: () => void
}

/**
 * Drag to dismiss for the sheet presentation: the host is a scroll-snap container whose first
 * snap target (the track) is the closed position. Scrolling or flicking there closes the popover;
 * a mouse drag decides on release and settles on a spring that starts at the release velocity.
 */
export function useSheet(host: HTMLElement, options: SheetOptions) {
  const { track, slot, ready, reduced, state, hide } = options

  const drag = usePointerDrag(() => (ready.value ? host : null), {
    axis: 'y',
    scroll: host,
    onStart: () => state('dragging', true),
    onEnd: (info) => {
      // A flick decides by its direction, a slow release by where momentum would carry it.
      const velocity = info.velocity.y
      const index = info.canceled
        ? Math.max(snap.index.value, 0)
        : isFlick(velocity)
          ? Number(velocity < 0)
          : snap.indexAt(host.scrollTop - info.projection.y)
      // Dragging down moves the scroll position toward 0: the scroll velocity is the opposite, in px/s.
      settleTo(index, info.canceled ? 0 : -velocity * 1000, () => {
        state('dragging', false)
        if (index === 0) hide()
        else snap.sync()
      })
    },
  })

  const snap = useSnapEngine(() => (ready.value ? host : null), {
    targets: [track, slot],
    // Scrolled or flicked down to the closed position (index 0): close. A mouse drag decides on release.
    onChange: (index) => {
      if (index !== 0 || drag.dragging.value || state('dragging')) return
      // Keyboard scrolling is never a request to close (the component's keydown guard stops most of it).
      if (modality() === 'keyboard') snap.snapTo(snap.positions().length - 1)
      else hide()
    },
  })

  /* A mouse release settles on a spring that starts at the release velocity, so the sheet carries on
     from the hand with no seam. Snapping stays off (the dragging state) until it arrives. */
  let settleFrame = 0
  let settleTarget = 0
  let settleDone: (() => void) | undefined

  function stopSettle() {
    cancelAnimationFrame(settleFrame)
    settleFrame = 0
    settleDone = undefined
  }

  /** Lands a settle in flight at once, for input that arrives before it ends. */
  function finishSettle() {
    if (!settleFrame) return
    const done = settleDone
    stopSettle()
    host.scrollTop = settleTarget
    done?.()
  }

  function settleTo(index: number, velocity: number, done: () => void) {
    stopSettle()
    const target = snap.positions()[index] ?? host.scrollTop
    const from = host.scrollTop
    if (reduced.value || Math.abs(target - from) < 1) {
      host.scrollTop = target
      done()
      return
    }
    const { duration = 0.4, bounce = 0 } = SPRING_DEFAULT
    // Motion's perceptual spring as physics, so the release velocity carries over.
    const frequency = (2 * Math.PI) / (duration * 1.2)
    const stiffness = frequency * frequency
    const generator = spring({
      keyframes: [from, target],
      velocity,
      stiffness,
      damping: 2 * (1 - bounce) * Math.sqrt(stiffness),
      mass: 1,
      restDelta: 0.5,
      restSpeed: 10,
    })
    settleDone = done
    settleTarget = target
    const start = performance.now()
    const step = (now: number) => {
      // A frame's timestamp can precede the release: never ask the spring for negative time.
      const { value, done: arrived } = generator.next(Math.max(0, now - start))
      host.scrollTop = arrived ? target : value
      if (!arrived) {
        settleFrame = requestAnimationFrame(step)
        return
      }
      const finish = settleDone
      stopSettle()
      finish?.()
    }
    settleFrame = requestAnimationFrame(step)
  }

  // A press or a wheel during a settle lands it first, so the new input starts from a detent.
  const interrupts = new AbortController()
  for (const type of ['pointerdown', 'wheel'] as const) {
    host.addEventListener(type, finishSettle, { capture: true, passive: true, signal: interrupts.signal })
  }
  onScopeDispose(() => {
    interrupts.abort()
    stopSettle()
  })
}
