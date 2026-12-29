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
let last: { hint: HTMLElement; box: DOMRect; at: number } | undefined
const see = (hint: HTMLElement, at: number) => (last = { hint, box: hint.getBoundingClientRect(), at })
const move = ({ target, newState, timeStamp: at }: ToggleEvent) => {
  const hint = target as HTMLElement
  if (hint.popover !== 'hint') return
  if (newState === 'closed') return void see(hint, at)
  // Chrome opens the next one first, and then closes the one before it.
  const open = document.querySelector<HTMLElement>('[popover="hint"]:popover-open')
  if (open) see(open, at)
  if (!last || last.hint === hint || at - last.at > 100 || calm()) return
  const { hint: before, box } = last
  requestAnimationFrame(() => {
    for (const fade of [...before.getAnimations(), ...hint.getAnimations()])
      if (fade instanceof CSSTransition) fade.finish()
    const now = hint.getBoundingClientRect()
    const x = box.x + box.width / 2 - now.x - now.width / 2
    hint.animate({ translate: [`${x}px ${box.y - now.y}px`, '0 0'] }, { duration: 180, easing: 'ease-out' })
  })
}
if (first('point/hint')) document.addEventListener('beforetoggle', move as EventListener, true)
