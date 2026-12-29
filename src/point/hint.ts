import { attribute } from '../build/attribute.ts'
import { calm } from '../build/gesture.ts'
import { first } from '../build/polyfill.ts'

/** What it says, without the shortcut in a <kbd>, which a screen reader knows from `aria-keyshortcuts`. */
const words = (node: Element | null) => {
  const copy = node?.cloneNode(true) as Element | undefined
  copy?.querySelectorAll('kbd').forEach((kbd) => kbd.remove())
  return (copy?.ariaLabel ?? copy?.textContent ?? '').replace(/\s+/g, ' ').trim()
}

// Browsers don't yet tell screen readers about hints in the same way, so the link is explicit:
// a hint names a button that has no name, and describes one that has.
attribute('interestfor', (trigger, id) => {
  const hint = document.getElementById(id)
  if (hint?.getAttribute('popover') !== 'hint') return
  const name = words(trigger)
  if (name === words(hint)) return
  hint.role ??= 'tooltip'
  const link = name ? 'aria-describedby' : 'aria-labelledby'
  if (!trigger.hasAttribute(link)) trigger.setAttribute(link, id)
})

// From one button to the next it is one hint that moves over, not two that blink.
let last: { hint: Element; box: DOMRect; at: number } | undefined
if (first('point/hint'))
  document.addEventListener(
    'beforetoggle',
    ({ target, newState, timeStamp: at }) => {
      const hint = target as HTMLElement
      if (hint.popover !== 'hint') return
      const seen = (hint: Element) => (last = { hint, box: hint.getBoundingClientRect(), at })
      if (newState === 'closed') return void seen(hint)
      // Chrome opens the next one first and closes the one before it after that.
      const open = document.querySelector('[popover="hint"]:popover-open')
      if (open) seen(open)
      if (!last || last.hint === hint || at - last.at > 100 || calm()) return
      const { hint: before, box } = last
      requestAnimationFrame(() => {
        for (const fade of [...before.getAnimations(), ...hint.getAnimations()]) fade.finish()
        const now = hint.getBoundingClientRect()
        const x = box.x + box.width / 2 - now.x - now.width / 2
        hint.animate({ translate: [`${x}px ${box.y - now.y}px`, '0 0'] }, { duration: 180, easing: 'ease-out' })
      })
    },
    true,
  )
