const never = new AbortController().signal

/** Presses that a hold has answered. One press has one answer, so nothing else moves with it. */
const answered = new WeakSet<PointerEvent>()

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

/** The click that ends a gesture is not a press. One from a key or a script, with no `detail`, is. */
export function swallowClick() {
  const swallow = (click: MouseEvent) => click.detail && (click.preventDefault(), click.stopPropagation())
  addEventListener('click', swallow, true)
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
        if (answered.has(down)) return
        held = true
        answered.add(down)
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

/** The person asked for less motion, so things are at their place at once. */
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** How hard the spring pulls. Nine tenths of the way take a quarter of a second. */
const PULL = 15
/** How far past its bottom a hand can pull it, in pixels. */
const ROOM = 64
/** The speed that one pixel of the wheel adds. */
const PUSH = 9

interface Glide {
  /** Pixels a second. */
  speed: number
  /** The time of its last frame. What takes over goes on from there. */
  now?: number
  stop: () => void
}
const glides = new WeakMap<HTMLElement, Glide>()
const axes = new WeakMap<HTMLElement, 'top' | 'left'>()

/** Which way it snaps. While it moves snapping is off, so the answer is remembered. */
function axisOf(scroller: HTMLElement) {
  const snap = getComputedStyle(scroller).scrollSnapType
  if (snap !== 'none') axes.set(scroller, snap.startsWith('y') ? 'top' : 'left')
  return axes.get(scroller) ?? 'left'
}
const offsetOf = (scroller: HTMLElement) => (axisOf(scroller) === 'top' ? scroller.scrollTop : scroller.scrollLeft)

/** Where a scroller ends while a hand pulls it past that. */
const bottoms = new WeakMap<HTMLElement, number>()
export const bottomOf = (scroller: HTMLElement) =>
  bottoms.get(scroller) ?? scroller.scrollHeight - scroller.clientHeight

/** Scrolls there. Past the bottom it sets `--pull`, and CSS makes that much more room. */
function go(scroller: HTMLElement, place: number) {
  const axis = axisOf(scroller)
  if (axis === 'top') {
    const bottom = bottomOf(scroller)
    if (place > bottom) {
      bottoms.set(scroller, bottom)
      scroller.style.setProperty('--pull', `${place - bottom}px`)
    } else if (bottoms.delete(scroller)) scroller.style.removeProperty('--pull')
  }
  scroller.scrollTo({ [axis]: place, behavior: 'instant' })
}

/**
 * Takes a scroll-snap container to a place on a spring that starts with the speed of the hand and
 * doesn't bounce. It feels the same in every browser, and focus that moves inside can't cut it short.
 * On the way the scroller has `scroll-snap-type: none`, at the end it fires one last `scrollend`.
 */
export function glide(scroller: HTMLElement, to: number, { speed, jump }: { speed?: number; jump?: boolean } = {}) {
  const before = glides.get(scroller)
  before?.stop()
  if (jump) {
    scroller.style.scrollSnapType = ''
    return go(scroller, to)
  }

  const way = offsetOf(scroller) - to
  let rush = (speed ?? before?.speed ?? 0) + PULL * way
  // Thrown harder than the way is long, it would fly past.
  if (rush * way < 0) rush = 0
  const still = calm()
  const over = new AbortController()
  const self: Glide = {
    speed: rush - PULL * way,
    now: before?.now,
    stop: () => (over.abort(), glides.delete(scroller)),
  }
  glides.set(scroller, self)
  scroller.style.scrollSnapType = 'none'
  // The browser scrolls with a finger, and it knows better.
  const give = () => {
    self.stop()
    if (bottoms.has(scroller)) go(scroller, bottomOf(scroller))
    scroller.style.scrollSnapType = ''
  }
  scroller.addEventListener('touchmove', give, { passive: true, signal: over.signal })

  let start = self.now
  requestAnimationFrame(function frame(now) {
    if (over.signal.aborted) return
    start ??= now
    self.now = now
    const time = (now - start) / 1000
    const fade = Math.exp(-PULL * time)
    const left = (way + rush * time) * fade
    self.speed = rush * fade - PULL * left
    // Near its place and slow. A push begins at the very place it comes back to.
    if (!still && Math.max(Math.abs(left), Math.abs(self.speed) / 60) >= 0.5 && scroller.isConnected) {
      go(scroller, to + left)
      return requestAnimationFrame(frame)
    }
    self.stop()
    const last = offsetOf(scroller)
    scroller.style.scrollSnapType = ''
    go(scroller, to)
    if (offsetOf(scroller) === last) scroller.dispatchEvent(new Event('scrollend'))
  })
}

/** Something inside that scrolls by itself has the wheel first. */
const scrolls = (event: Event, scroller: Element) =>
  event
    .composedPath()
    .slice(0, event.composedPath().indexOf(scroller))
    .some(
      (inner) =>
        inner instanceof Element &&
        inner.scrollHeight > inner.clientHeight + 1 &&
        /auto|scroll/.test(getComputedStyle(inner).overflowY),
    )

/**
 * Lets a mouse or a pen drag a scroll-snap container the way a finger does, with a throw at the end.
 * Touch and trackpads already scroll it natively, so they are left alone. `stops` returns every
 * place it may rest, as scroll offsets along its axis. A mouse and a trackpad pull it past its bottom
 * too, less and less, and it springs back.
 */
export function drag(scroller: HTMLElement, stops: () => number[], signal = never) {
  scroller.addEventListener('pointerdown', press, { signal })
  // The browser's own bounce moves what is inside and shows what is behind it, so the CSS turns it off
  // with `overscroll-behavior: none`. Every turn of the wheel is a small push instead.
  scroller.addEventListener('wheel', push, { signal, passive: true })

  function push(event: WheelEvent) {
    const past = axisOf(scroller) === 'top' ? offsetOf(scroller) - bottomOf(scroller) : -ROOM
    if (past < -1 || (past < 1 && event.deltaY <= 0) || event.ctrlKey || scrolls(event, scroller)) return
    const speed = (glides.get(scroller)?.speed ?? 0) + event.deltaY * PUSH * (1 - past / ROOM)
    glide(scroller, bottomOf(scroller), { speed: Math.min(speed, 1500) })
  }

  function press(down: PointerEvent) {
    const target = down.composedPath()[0] as Element
    if (down.pointerType === 'touch' || down.button || target.closest('input, select, textarea, [contenteditable]'))
      return

    const at = ({ clientX, clientY }: PointerEvent) => (axisOf(scroller) === 'top' ? clientY : clientX)
    // What is still on its way is caught in the hand.
    const caught = glides.get(scroller)
    caught?.stop()
    const from = at(down) + offsetOf(scroller)
    let last = down
    let speed = 0
    let place = 0
    let dragging = false

    const over = new AbortController()
    const until = { signal: AbortSignal.any([signal, over.signal]) }
    const stop = (event: Event) => event.preventDefault()
    addEventListener('dragstart', stop, until)
    // Where the cursor is a hand there is no text to select, also not in the rows below.
    if (getComputedStyle(target).cursor === 'grab') addEventListener('selectstart', stop, until)
    scroller.style.cursor = 'grabbing'

    const drop = () => (over.abort(), (scroller.style.cursor = ''))
    const rest = () => {
      drop()
      if (dragging) swallowClick()
      else if (!caught) return

      // A hand that held still before it let go did not throw.
      if (performance.now() - last.timeStamp > 60) speed = 0
      const aim = offsetOf(scroller) + speed * 180
      const to = stops().reduce((a, b) => (Math.abs(b - aim) < Math.abs(a - aim) ? b : a))
      glide(scroller, to, { speed: speed * 1000 })
    }
    follow(
      down,
      {
        move(event) {
          if (!dragging && (answered.has(down) || Math.abs(at(event) - at(down)) < 5)) return
          if (!dragging) {
            dragging = true
            axisOf(scroller)
            scroller.style.scrollSnapType = 'none'
            getSelection()?.removeAllRanges()
            addEventListener('selectstart', stop, until)
            // Safari scrolls towards a mouse that has left the scroller, as if it selected text.
            scroller.addEventListener('scroll', () => go(scroller, place), until)
            if (down.isTrusted) scroller.setPointerCapture(down.pointerId)
          }
          // The press took the focus from somewhere, and that may have sent it on its way.
          glides.get(scroller)?.stop()
          speed = (at(last) - at(event)) / Math.max(1, event.timeStamp - last.timeStamp)
          last = event
          place = from - at(event)
          const past = (place - bottomOf(scroller)) * 0.55
          if (axisOf(scroller) === 'top' && past > 0) {
            speed = 0
            place = bottomOf(scroller) + (past * ROOM) / (past + ROOM)
          }
          go(scroller, place)
        },
        end: rest,
        // On a tablet the browser scrolls with a pen as well, and takes over.
        cancel: () => (down.pointerType === 'pen' ? (drop(), (scroller.style.scrollSnapType = '')) : rest()),
      },
      signal,
    )
  }
}
