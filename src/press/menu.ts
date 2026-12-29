import { attribute } from '../build/attribute.ts'
import { type Follow, hold } from '../build/gesture.ts'
import { first } from '../build/polyfill.ts'
import { begins } from '../build/text.ts'

const MENU = '[focusgroup~="menu"]'
const ITEM = `${MENU} > :is(button, a, label):not(:disabled, [aria-disabled="true"])`

/** The popover is the menu itself. A sheet with a heading has the menu inside. */
const POPOVER = `[popover]:is(${MENU}, :has(> ${MENU}))`

const items = (popover: Element) => [...popover.querySelectorAll<HTMLElement>(ITEM)]
/** The menu that a button opens. */
export const menuOf = (button: Element | null) => {
  const id = button?.getAttribute('commandfor')
  const popover = id ? document.getElementById(id) : null
  return popover?.matches(POPOVER) ? popover : null
}
const itemAt = ({ clientX, clientY }: PointerEvent) =>
  document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>(ITEM)

/** Press, slide to an item and let go on it, as one move. For a pointer that is still down. */
export const slide: Follow = {
  move: (event) => itemAt(event)?.focus(),
  end: (event) => itemAt(event)?.click(),
}

/** Presses the menu's own button. A pointer that is still down can go on to an item. */
export function open(button: HTMLElement, popover: HTMLElement, down?: PointerEvent) {
  button.click()
  // The browser closes a layer when a press that began outside ends outside. This one ends inside.
  if (down?.isTrusted && popover.matches(':popover-open')) popover.setPointerCapture(down.pointerId)
}

attribute('commandfor', (button, _id, signal) => {
  const popover = menuOf(button)
  if (!popover) return
  const menu = popover.matches(MENU) ? popover : popover.querySelector<HTMLElement>(MENU)!
  button.ariaHasPopup = 'menu'
  if (!menu.ariaLabel && !menu.hasAttribute('aria-labelledby') && !menu.ariaLabelledByElements?.length)
    menu.ariaLabelledByElements = [button]

  hold(
    button,
    {
      // A mouse opens it on the way down, as system menus do. A finger may be about to scroll.
      wait: ({ pointerType }) => (pointerType === 'mouse' ? 0 : 150),
      press: () => !popover.matches(':popover-open'),
      start: (event) => open(button, popover, event),
      ...slide,
    },
    signal,
  )
})

/** The letters typed so far. A pause of a second starts a new word. */
let word = ''
let typedAt = 0

/** The last thing the user did. A menu opened from the keyboard takes the focus, a clicked one does not. */
let keyboard = false

const on = first('press/menu') ? (document.addEventListener.bind(document) as Document['addEventListener']) : undefined

on?.('pointerdown', () => (keyboard = false), true)
on?.(
  'toggle',
  ({ target, newState }) => {
    if (newState === 'open' && keyboard && (target as Element).matches(POPOVER)) items(target as Element)[0]?.focus()
  },
  true,
)

on?.(
  'keydown',
  (event) => {
    keyboard = true
    const target = event.target as HTMLElement
    const closed = menuOf(target.closest('button'))
    if (closed && event.key === 'ArrowDown') {
      event.preventDefault()
      if (closed.matches(':popover-open')) items(closed)[0]?.focus()
      else target.click()
      return
    }
    const menu = target.closest(MENU)
    if (!menu || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return
    // Closed first, so Tab goes on from the menu's button.
    if (event.key === 'Tab') return menu.closest<HTMLElement>('[popover]')?.hidePopover()
    const all = items(menu)
    const from = all.indexOf(target)
    if (event.timeStamp - typedAt > 1000) word = ''
    // A space presses the item, unless it is in the middle of a word.
    const letter = event.key.length === 1 && (word || event.key !== ' ')
    if (letter) {
      word += event.key.toLowerCase()
      typedAt = event.timeStamp
      // Not a press, whatever it finds.
      event.preventDefault()
    }
    // The same letter again goes on to the next one with it.
    const same = new Set(word).size === 1
    const at = same ? from + 1 : Math.max(from, 0)
    const next =
      event.key === 'Home'
        ? all[0]
        : event.key === 'End'
          ? all.at(-1)
          : letter
            ? [...all.slice(at), ...all.slice(0, at)].find((item) =>
                begins(item.innerText.trim(), same ? word[0]! : word),
              )
            : undefined
    if (!next) return
    event.preventDefault()
    next.focus()
  },
  true,
)

// Hover and focus are one highlight, and a chosen command closes the menu.
on?.('pointermove', ({ target, pointerType }) => {
  const item = (target as Element).closest?.<HTMLElement>(ITEM)
  if (item && pointerType === 'mouse') item.focus()
})
on?.('click', (event) => {
  const item = (event.target as Element).closest(ITEM)
  if (!item || event.defaultPrevented || item.matches('label, [role="menuitemcheckbox"], [role="menuitemradio"]'))
    return
  item.closest<HTMLElement>('[popover]')?.hidePopover()
})
on?.('focusout', ({ target, relatedTarget }) => {
  const popover = (target as Element).closest?.(MENU)?.closest<HTMLElement>('[popover]')
  if (!popover || !relatedTarget || popover.contains(relatedTarget as Node)) return
  if (menuOf(relatedTarget as Element) !== popover) popover.hidePopover()
})
