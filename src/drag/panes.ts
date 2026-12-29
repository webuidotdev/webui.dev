import { attribute } from '../build/attribute.ts'
import { follow } from '../build/gesture.ts'

/**
 * `<hr tabindex="0">` between two parts of `.panes`: a border you can move. HTML has the separator
 * already, and one that takes the focus is a control. It sets the size of the part before it, and how
 * small or large that part may get is plain CSS: `min-inline-size`, `max-inline-size`.
 */
attribute('tabindex', (line, _value, signal) => {
  const box = line.parentElement
  const pane = line.previousElementSibling as HTMLElement | null
  if (line.localName !== 'hr' || !pane || !box?.matches('.panes')) return
  const lying = line.ariaOrientation === 'horizontal'
  const [length, property] = lying ? (['height', 'blockSize'] as const) : (['width', 'inlineSize'] as const)
  const size = () => pane.getBoundingClientRect()[length]
  const toEnd = () => (!lying && box.matches(':dir(rtl)') ? -1 : 1)

  const say = () => {
    line.ariaValueNow = String(Math.round((size() / box.getBoundingClientRect()[length]) * 100))
  }
  /** Asks for a size and keeps what the browser made of it. */
  const set = (to: number) => {
    pane.hidden = false
    // Only this part gives way when there is not enough room.
    pane.style.flexShrink = '999'
    pane.style[property] = `${Math.max(0, to)}px`
    pane.style[property] = `${size()}px`
    say()
  }
  const changed = () => line.dispatchEvent(new Event('change', { bubbles: true }))
  const fold = () => {
    pane.hidden = !pane.hidden
    say()
    changed()
  }

  line.ariaOrientation = lying ? 'horizontal' : 'vertical'
  line.ariaControlsElements = [pane]
  const resize = new ResizeObserver(say)
  resize.observe(box)
  signal.addEventListener('abort', () => resize.disconnect())

  line.addEventListener('dblclick', fold, { signal })
  line.addEventListener(
    'pointerdown',
    (down) => {
      if (down.button) return
      const place = ({ clientX, clientY }: PointerEvent) => (lying ? clientY : clientX * toEnd())
      const [from, start, folded] = [size(), place(down), pane.hidden]
      const before = pane.style[property]
      const back = () => {
        pane.style[property] = before
        pane.hidden = folded
        say()
      }
      let moved = false
      down.preventDefault()
      line.focus({ focusVisible: false } as FocusOptions)
      if (down.isTrusted) line.setPointerCapture(down.pointerId)
      const move = (event: PointerEvent) => {
        const to = from + place(event) - start
        moved ||= to !== from
        if (!moved) return
        set(to)
        // Pushed far beyond its smallest size, it goes away, and comes back as large as it was.
        if (to < size() / 2) {
          back()
          pane.hidden = true
          say()
        }
      }
      follow(down, { move, end: () => moved && changed(), cancel: back }, signal)
    },
    { signal },
  )
  line.addEventListener(
    'keydown',
    (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      const step = lying
        ? { ArrowUp: -16, ArrowDown: 16 }[event.key]
        : { ArrowLeft: -16 * toEnd(), ArrowRight: 16 * toEnd() }[event.key]
      if (event.key === 'Enter') fold()
      else if (event.key === 'Home') set(0)
      else if (event.key === 'End') set(box.getBoundingClientRect()[length])
      else if (step) {
        if (step > 0 || !pane.hidden) set(size() + step)
      } else return
      event.preventDefault()
      if (event.key !== 'Enter') changed()
    },
    { signal },
  )
})
