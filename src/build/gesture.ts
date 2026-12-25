/** Every place the scroller may stop, as scroll offsets along its axis. */
type Stops = () => number[]

/**
 * Lets a mouse drag a scroll-snap container the way a finger does, with a throw at the end.
 * Touch, pens and trackpads already scroll it natively, so they are left alone.
 */
export function drag(scroller: HTMLElement, stops: Stops, signal: AbortSignal = new AbortController().signal) {
  scroller.addEventListener('pointerdown', press, { signal })

  function press(event: PointerEvent) {
    const target = event.composedPath()[0] as Element
    if (event.pointerType !== 'mouse' || event.button || target.closest('input, select, textarea, [contenteditable]'))
      return

    const vertical = getComputedStyle(scroller).scrollSnapType.startsWith('y')
    const at = ({ clientX, clientY }: PointerEvent) => (vertical ? clientY : clientX)
    const offset = () => (vertical ? scroller.scrollTop : scroller.scrollLeft)
    const go = (to: number, behavior: ScrollBehavior) =>
      scroller.scrollTo({ [vertical ? 'top' : 'left']: to, behavior })

    const from = at(event) + offset()
    let last = event
    let speed = 0
    let dragging = false

    const over = new AbortController()
    const until = { signal: AbortSignal.any([signal, over.signal]) }
    const stop = (e: Event) => e.preventDefault()
    addEventListener('dragstart', stop, until)
    addEventListener('pointercancel', () => over.abort(), until)
    addEventListener('pointerup', release, until)
    addEventListener(
      'pointermove',
      (move) => {
        if (!dragging && Math.abs(at(move) - at(event)) < 5) return
        if (!dragging) {
          dragging = true
          scroller.style.scrollSnapType = 'none'
          getSelection()?.removeAllRanges()
          addEventListener('selectstart', stop, until)
        }
        speed = (at(last) - at(move)) / Math.max(1, move.timeStamp - last.timeStamp)
        last = move
        go(from - at(move), 'instant')
      },
      until,
    )

    function release() {
      over.abort()
      if (!dragging) return
      // The click that ends a drag is not a press.
      const swallow = (click: Event) => click.stopPropagation()
      addEventListener('click', swallow, { capture: true, once: true })
      setTimeout(() => removeEventListener('click', swallow, true))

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
