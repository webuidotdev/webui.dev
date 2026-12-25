import { attribute } from '../build/attribute.ts'
import { hold } from '../build/gesture.ts'

/**
 * `<button hold-confirm>`: a press counts after it was held for `--hold`. Then the button is pressed
 * for real, so `type="submit"`, `command` and click listeners work as always.
 */
attribute('hold-confirm', (button, _value, signal) => {
  let confirmed = false
  let timer: ReturnType<typeof setTimeout> | undefined
  /** When a finger, a mouse or a key was last on the button. */
  let touched = -Infinity

  const press = () => (button.setAttribute('holding', ''), undefined)
  const cancel = () => (clearTimeout(timer), (timer = undefined), button.removeAttribute('holding'))
  const wait = () => {
    const time = getComputedStyle(button).getPropertyValue('--hold') || '1s'
    return Number.parseFloat(time) * (time.endsWith('ms') ? 1 : 1000)
  }
  const start = () => {
    cancel()
    confirmed = true
    button.click()
    confirmed = false
  }

  hold(button, { wait, press, start, cancel }, signal)

  const isKey = ({ key }: KeyboardEvent) => key === 'Enter' || key === ' '
  button.addEventListener(
    'keydown',
    (event) => {
      if (!isKey(event)) return
      event.preventDefault()
      if (event.repeat || timer) return
      press()
      timer = setTimeout(start, wait())
    },
    { signal },
  )
  for (const type of ['keyup', 'blur'] as const) button.addEventListener(type, cancel, { signal })
  for (const type of ['pointerdown', 'pointerup', 'keydown', 'keyup'] as const)
    button.addEventListener(type, ({ timeStamp }) => (touched = timeStamp), { signal })

  // A quick press does nothing. A screen reader or a voice command has no way to hold, it just clicks.
  button.addEventListener(
    'click',
    (event) => {
      if (confirmed || event.timeStamp - touched > 500) return
      event.preventDefault()
      event.stopImmediatePropagation()
    },
    { capture: true, signal },
  )
})
