import { attribute } from '../build/attribute.ts'
import { type Follow, hold } from '../build/gesture.ts'
import { first } from '../build/polyfill.ts'
import { begins } from '../build/text.ts'

const MENU = '[focusgroup~="menu"]'
const ITEM = `${MENU} > :is(button, a, label):not(:disabled, [aria-disabled="true"])`

/** The popover is the menu itself. A drawer with a heading has the menu inside. */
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

/** In a bar of menus, the button beside the one that opened this menu. */
function neighbor(menu: Element, step: number) {
  const bars = document.querySelectorAll('[focusgroup~="menubar"]')
  for (const bar of bars) {
    const keys = [...bar.querySelectorAll<HTMLElement>(':is(button, a):not(:disabled)')]
    const at = keys.findIndex((key) => menuOf(key)?.contains(menu))
    if (at >= 0) return keys.at((at + step) % keys.length)
  }
}

/** Press, slide to an item and let go on it, as one move. For a pointer that is still down. */
export const slide: Follow = {
  move: (event) => itemAt(event)?.focus(),
  end: (event) => itemAt(event)?.click(),
}

/** Presses the menu's own button. A pointer that is still down can go on to an item. */
export function open(button: HTMLElement, popover: HTMLElement, down?: PointerEvent) {
  button.click()
  const isOpen = () => popover.matches(':popover-open')
  if (!down || !isOpen()) return
  // The browser closes a layer when a press that began outside ends outside. This one ends inside.
  if (down.isTrusted) popover.setPointerCapture(down.pointerId)
  // Safari hands the pointer over only with its next event. When a finger lay still, that is the end of
  // the press, and it has closed the menu by then.
  popover.addEventListener(
    'gotpointercapture',
    () => {
      const again = () => isOpen() || popover.showPopover({ source: button })
      if (isOpen()) addEventListener('pointerup', again, { capture: true, once: true })
      setTimeout(() => removeEventListener('pointerup', again, true))
    },
    { once: true },
  )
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

/** The letters typed so far. After a pause of a second they begin a new word. */
let word = ''
let typed = 0

/** The last thing the user did. A menu opened from the keyboard takes the focus, a clicked one does not. */
let keyboard = false

/** The next item that begins with the word and this letter. The same letter again goes on to the one after. */
function find(all: HTMLElement[], from: number, letter: string) {
  const again = !word.replaceAll(letter, '')
  const at = again ? from + 1 : Math.max(from, 0)
  return [...all.slice(at), ...all.slice(0, at)].find((item) =>
    begins(item.innerText.trim(), again ? letter : word + letter),
  )
}

const on = first('press/menu') ? (document.addEventListener.bind(document) as Document['addEventListener']) : undefined

on?.('pointerdown', () => (keyboard = false), true)
on?.(
  'toggle',
  ({ target, newState }) => {
    word = ''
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
    if (!menu || event.ctrlKey || event.metaKey || event.altKey) return
    // It closes and gives the focus back to its button, and Tab goes on from there. A drawer around it stays.
    if (event.key === 'Tab') {
      if (menu.matches('[popover]')) (menu as HTMLElement).hidePopover()
      return
    }
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
    const beside = step && neighbor(menu, menu.matches(':dir(rtl)') ? -step : step)
    if (beside) {
      event.preventDefault()
      beside.focus()
      if (menuOf(beside)) beside.click()
      return
    }
    const all = items(menu)
    const from = all.indexOf(target)
    if (event.timeStamp - typed > 1000) word = ''
    const letter = event.key.length === 1 && (word || event.key !== ' ') ? event.key : ''
    const next = letter ? find(all, from, letter) : { Home: all[0], End: all.at(-1) }[event.key]
    // In the middle of a word that no item has, a letter is no shortcut either. But a space presses the item.
    if (letter && (next || (word && letter !== ' '))) {
      word += letter
      typed = event.timeStamp
      event.preventDefault()
    }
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
