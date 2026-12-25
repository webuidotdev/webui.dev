import { attribute } from '../element/element.ts'

const words = (node: Element | null) => (node?.ariaLabel ?? node?.textContent ?? '').replace(/\s+/g, ' ').trim()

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
