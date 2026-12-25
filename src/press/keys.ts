import { first } from '../build/polyfill.ts'

const apple = /Mac|iP/.test(globalThis.navigator?.platform ?? '')

/** `Meta` is the command key: ⌘ on Apple devices, Ctrl on the others. */
const matches = (shortcut: string, event: KeyboardEvent) => {
  const keys = shortcut.split('+')
  const key = keys.pop() || '+'
  const has = (name: string) => keys.includes(name)
  const control = has('Control') || (has('Meta') && !apple)
  return (
    event.key.toLowerCase() === (key === 'Space' ? ' ' : key.toLowerCase()) &&
    event.ctrlKey === control &&
    event.metaKey === (has('Meta') && apple) &&
    event.altKey === has('Alt') &&
    (event.shiftKey === has('Shift') || (key.length === 1 && !/[a-z]/i.test(key)))
  )
}

// `aria-keyshortcuts` already tells a screen reader about the shortcut. This makes it work.
function press(event: KeyboardEvent) {
  if (event.defaultPrevented || event.repeat || event.isComposing) return
  const typing = (event.target as Element).closest?.('input, textarea, select, [contenteditable]')
  if (typing && !event.ctrlKey && !event.metaKey && !event.altKey) return

  const modal = [...document.querySelectorAll('dialog:modal')].at(-1)
  for (const element of (modal ?? document).querySelectorAll<HTMLElement>('[aria-keyshortcuts]')) {
    if (!element.ariaKeyShortcuts!.split(' ').some((shortcut) => matches(shortcut, event))) continue
    if (!element.checkVisibility() || element.matches(':disabled, [aria-disabled="true"], [inert] *')) continue
    event.preventDefault()
    if (element.matches('input:not([type="checkbox"], [type="radio"]), textarea, select')) element.focus()
    else element.click()
    return
  }
}
if (first('press/keys')) document.addEventListener('keydown', press)
