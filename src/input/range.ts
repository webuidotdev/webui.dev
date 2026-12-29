import { attribute } from '../build/attribute.ts'
import { follow } from '../build/gesture.ts'

/**
 * `<fieldset class="range">` around two `<input type="range">`: one line with two knobs. They never
 * pass each other, a press on the line moves the nearer one, and a form sends both as always.
 */
attribute('type', (input, type, signal) => {
  const box = type === 'range' ? input.closest<HTMLElement>('fieldset.range') : null
  const knobs = [...(box?.querySelectorAll<HTMLInputElement>('[type="range"]') ?? [])]
  // The second one speaks for both.
  if (!box || knobs.length !== 2 || knobs[1] !== input) return
  const [low, high] = knobs as [HTMLInputElement, HTMLInputElement]
  const share = ({ value, min, max }: HTMLInputElement) => (+value - (+min || 0)) / ((+max || 100) - (+min || 0))

  const draw = () => {
    box.style.setProperty('--low', String(share(low)))
    box.style.setProperty('--high', String(share(high)))
    // When both are at the end, the one that can still move lies on top.
    low.style.zIndex = share(low) > 0.5 ? '2' : ''
  }
  // Before anyone reads the value, on the way down to the input.
  box.addEventListener(
    'input',
    ({ target }) => {
      if (target === low && +low.value > +high.value) low.value = high.value
      if (target === high && +high.value < +low.value) high.value = low.value
      draw()
    },
    { signal, capture: true },
  )
  low.form?.addEventListener('reset', () => setTimeout(draw), { signal })
  box.addEventListener(
    'pointerdown',
    (down) => {
      const line = low.getBoundingClientRect()
      if (down.button || knobs.includes(down.target as HTMLInputElement)) return
      if (down.clientY < line.top || down.clientY > line.bottom || low.matches(':disabled')) return
      const place = ({ clientX }: PointerEvent) => {
        // The middle of a knob never comes nearer to the end than half of its width.
        const half = 0.75 * Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
        const at = (clientX - line.left - half) / (line.width - 2 * half)
        return box.matches(':dir(rtl)') ? 1 - at : at
      }
      const at = place(down)
      const [a, b] = [share(low), share(high)]
      const knob = Math.abs(at - a) < Math.abs(at - b) || (a === b && at < a) ? low : high
      const move = (event: PointerEvent) => {
        const before = knob.value
        knob.value = String((+knob.min || 0) + place(event) * ((+knob.max || 100) - (+knob.min || 0)))
        if (knob.value !== before) knob.dispatchEvent(new Event('input', { bubbles: true }))
      }
      down.preventDefault()
      knob.focus({ focusVisible: false } as FocusOptions)
      move(down)
      follow(down, { move, end: () => knob.dispatchEvent(new Event('change', { bubbles: true })) }, signal)
    },
    { signal },
  )
  draw()
})
