const never = new AbortController().signal

export interface Follow {
  move?: (event: PointerEvent) => void
  /** Let go. */
  end?: (event: PointerEvent) => void
  /** The browser took the pointer to scroll, or the person pressed Escape. */
  cancel?: () => void
}

/** Follows a pointer that is down until it is let go. Returns a function that stops earlier. */
export function follow(down: PointerEvent, { move, end, cancel }: Follow, signal: AbortSignal = never) {
  const over = new AbortController()
  const until = { signal: AbortSignal.any([signal, over.signal]) }
  const stop = () => over.abort()
  const on = (type: 'pointermove' | 'pointerup' | 'pointercancel', run: (event: PointerEvent) => void) =>
    addEventListener(type, (event) => event.pointerId === down.pointerId && run(event), until)

  on('pointermove', (event) => move?.(event))
  on('pointerup', (event) => (stop(), end?.(event)))
  on('pointercancel', () => (stop(), cancel?.()))
  addEventListener('keydown', ({ key }) => key === 'Escape' && (stop(), cancel?.()), until)
  return stop
}

/** The click that ends a gesture is not a press. */
export function swallowClick() {
  const swallow = (click: Event) => (click.preventDefault(), click.stopPropagation())
  addEventListener('click', swallow, { capture: true, once: true })
  setTimeout(() => removeEventListener('click', swallow, true))
}

export interface Hold extends Follow {
  /** How long to hold still before it starts, in ms. */
  wait?: number | ((down: PointerEvent) => number)
  /** Pressed. Return false to leave this press alone. */
  press?: (event: PointerEvent) => unknown
  /** Held long enough. From now on the finger is ours and the page doesn't scroll. */
  start: (event: PointerEvent) => void
}

/**
 * Hold, slide and let go, in one gesture. Moving before the time is up is a scroll or a swipe and
 * cancels it. `move` and `end` come only after `start`, `cancel` comes whenever it doesn't work out.
 */
export function hold(target: HTMLElement, { wait = 450, press, start, move, end, cancel }: Hold, signal = never) {
  let held = false

  target.addEventListener(
    'pointerdown',
    (down) => {
      held = false
      if (down.button || press?.(down) === false) return
      const begin = () => {
        held = true
        if (down.pointerType === 'touch') navigator.vibrate?.(8)
        // The press of a mouse has put a caret into the text, ready to select from there.
        const caret = getSelection()
        if (caret?.isCollapsed && target.contains(caret.anchorNode)) caret.removeAllRanges()
        start(down)
      }
      const time = typeof wait === 'number' ? wait : wait(down)
      const timer = time ? setTimeout(begin, time) : undefined
      const drop = () => (clearTimeout(timer), cancel?.())
      const stop = follow(
        down,
        {
          move(event) {
            if (held) move?.(event)
            else if (Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) > 10) {
              stop()
              drop()
            }
          },
          end(event) {
            if (!held) return drop()
            end?.(event)
            swallowClick()
            // A finger still has its touchend to come.
            if (down.pointerType === 'mouse') held = false
          },
          cancel: drop,
        },
        signal,
      )
      if (!time) begin()
    },
    { signal },
  )
  // A finger scrolls the page and calls up the system menu, unless it's told not to.
  const mine = (event: Event) => held && event.cancelable && event.preventDefault()
  for (const type of ['touchmove', 'touchend'] as const) target.addEventListener(type, mine, { signal, passive: false })
  // A mouse selects the text it slides over and drags links and images away.
  for (const type of ['contextmenu', 'selectstart', 'dragstart'] as const)
    target.addEventListener(type, mine, { signal })
}

/**
 * Lets a mouse drag a scroll-snap container the way a finger does, with a throw at the end.
 * Touch, pens and trackpads already scroll it natively, so they are left alone. `stops` returns
 * every place it may rest, as scroll offsets along its axis.
 */
export function drag(scroller: HTMLElement, stops: () => number[], signal = never) {
  scroller.addEventListener('pointerdown', press, { signal })

  function press(down: PointerEvent) {
    const target = down.composedPath()[0] as Element
    if (down.pointerType !== 'mouse' || down.button || target.closest('input, select, textarea, [contenteditable]'))
      return

    const vertical = getComputedStyle(scroller).scrollSnapType.startsWith('y')
    const at = ({ clientX, clientY }: PointerEvent) => (vertical ? clientY : clientX)
    const offset = () => (vertical ? scroller.scrollTop : scroller.scrollLeft)
    const go = (to: number, behavior: ScrollBehavior) =>
      scroller.scrollTo({ [vertical ? 'top' : 'left']: to, behavior })

    const from = at(down) + offset()
    let last = down
    let speed = 0
    let dragging = false

    const over = new AbortController()
    const until = { signal: AbortSignal.any([signal, over.signal]) }
    const stop = (event: Event) => event.preventDefault()
    addEventListener('dragstart', stop, until)

    follow(
      down,
      {
        move(event) {
          if (!dragging && Math.abs(at(event) - at(down)) < 5) return
          if (!dragging) {
            dragging = true
            scroller.style.scrollSnapType = 'none'
            getSelection()?.removeAllRanges()
            addEventListener('selectstart', stop, until)
          }
          speed = (at(last) - at(event)) / Math.max(1, event.timeStamp - last.timeStamp)
          last = event
          go(from - at(event), 'instant')
        },
        end: rest,
        cancel: rest,
      },
      signal,
    )

    function rest() {
      over.abort()
      if (!dragging) return
      swallowClick()

      const aim = offset() + speed * 180
      const target = stops().reduce((a, b) => (Math.abs(b - aim) < Math.abs(a - aim) ? b : a))
      const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches && Math.abs(target - offset()) >= 1
      // Snapping comes back first, so whoever listens to scrollend sees the scroller at rest.
      const settle = () => (scroller.style.scrollSnapType = '')
      // The scrollend of the drag itself is over by the next frame.
      requestAnimationFrame(() => {
        scroller.addEventListener('scrollend', settle, { once: true, capture: true })
        go(target, smooth ? 'smooth' : 'instant')
        if (!smooth) scroller.dispatchEvent(new Event('scrollend'))
      })
    }
  }
}
