import { attribute } from '../element/element.ts'

const MENU = '[focusgroup~="menu"]'
const ITEM = `${MENU} > :is(button, a, label):not(:disabled, [aria-disabled="true"])`

const items = (menu: Element) => [...menu.querySelectorAll<HTMLElement>(ITEM)]
const popoverOf = (trigger: Element | null) => {
  const id = trigger?.getAttribute('commandfor') ?? trigger?.getAttribute('popovertarget')
  const popover = id ? document.getElementById(id) : null
  return popover?.matches(`:has(> ${MENU})`) ? popover : null
}

/** The last thing the user did. A menu opened from the keyboard takes the focus, a clicked one does not. */
let keyboard = false

attribute('focusgroup', (menu, value) => {
  const popover = menu.closest<HTMLElement>('[popover]')
  if (!/\bmenu\b/.test(value) || !popover) return
  const trigger = document.querySelector(
    `:is([commandfor], [popovertarget])[aria-haspopup], :is([commandfor="${popover.id}"], [popovertarget="${popover.id}"])`,
  )
  if (popoverOf(trigger) !== popover) return
  trigger!.ariaHasPopup = 'menu'
  if (!menu.ariaLabel && !menu.hasAttribute('aria-labelledby')) menu.ariaLabelledByElements = [trigger!]
})

globalThis.document?.addEventListener('pointerdown', () => (keyboard = false), true)

globalThis.document?.addEventListener(
  'toggle',
  ({ target, newState }) => {
    if (newState === 'open' && keyboard && (target as Element).matches(`:has(> ${MENU})`))
      items(target as Element)[0]?.focus()
  },
  true,
)

globalThis.document?.addEventListener(
  'keydown',
  (event) => {
    keyboard = true
    const target = event.target as HTMLElement
    const closed = popoverOf(target.closest('button'))
    if (closed && event.key === 'ArrowDown') {
      event.preventDefault()
      if (closed.matches(':popover-open')) items(closed)[0]?.focus()
      else target.click()
      return
    }
    const menu = target.closest(MENU)
    if (!menu || event.ctrlKey || event.metaKey || event.altKey) return
    const all = items(menu)
    const from = all.indexOf(target)
    const typed = event.key.length === 1 && event.key !== ' ' ? event.key.toLowerCase() : ''
    const next =
      event.key === 'Home'
        ? all[0]
        : event.key === 'End'
          ? all.at(-1)
          : typed
            ? [...all.slice(from + 1), ...all.slice(0, from + 1)].find((item) =>
                item.innerText.trim().toLowerCase().startsWith(typed),
              )
            : undefined
    if (!next) return
    event.preventDefault()
    next.focus()
  },
  true,
)

// Hover and focus are one highlight, and a chosen command closes the menu.
globalThis.document?.addEventListener('pointermove', ({ target, pointerType }) => {
  const item = (target as Element).closest<HTMLElement>(ITEM)
  if (item && pointerType === 'mouse') item.focus()
})
globalThis.document?.addEventListener('click', (event) => {
  const item = (event.target as Element).closest(ITEM)
  if (!item || event.defaultPrevented || item.matches('label, [role="menuitemcheckbox"], [role="menuitemradio"]'))
    return
  item.closest<HTMLElement>('[popover]')?.hidePopover()
})
globalThis.document?.addEventListener('focusout', ({ target, relatedTarget }) => {
  const popover = (target as Element).closest?.(MENU)?.closest<HTMLElement>('[popover]')
  if (
    !popover ||
    !relatedTarget ||
    popover.contains(relatedTarget as Node) ||
    popoverOf(relatedTarget as Element) === popover
  )
    return
  popover.hidePopover()
})
