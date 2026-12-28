import { attribute } from '../build/attribute.ts'
import { first } from '../build/polyfill.ts'

const apple = /Mac|iP/.test(globalThis.navigator?.platform ?? '')
const MODIFIERS = ['Control', 'Alt', 'Shift', 'Meta']
const MENU = '[focusgroup~="menu"]'
/** What is closed can be on the screen a little longer, until it has faded out. */
const CLOSED = '[popover]:not(:popover-open), dialog:not([open], [popover])'
const FIELD =
  ':is(input:not([type="checkbox"], [type="radio"], [type="button"], [type="submit"], [type="reset"], [type="file"]), textarea, select)'

/** `Meta` is the command key: ⌘ on Apple devices, Ctrl on the others. */
const local = (shortcut: string) => (apple ? shortcut : shortcut.replace(/\bMeta\b/gi, 'Control'))

/** The keys of one shortcut, in the order every computer writes them. */
function keysOf(shortcut: string) {
  const written = local(shortcut).split('+')
  const key = written.pop() || 'Plus'
  return [...MODIFIERS.filter((name) => written.some((each) => each.toLowerCase() === name.toLowerCase())), key]
}

const signs: Record<string, string> = {
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Escape: 'Esc',
  Space: '␣',
  Plus: '+',
  ...(apple
    ? { Control: '⌃', Alt: '⌥', Shift: '⇧', Meta: '⌘', Enter: '↩', Backspace: '⌫', Delete: '⌦', Tab: '⇥' }
    : { Control: 'Ctrl', Delete: 'Del' }),
}

/** What is printed on the keys: `Meta+K` is ⌘K on a Mac and Ctrl+K elsewhere. */
export const hotkey = (shortcut: string) =>
  keysOf(shortcut)
    .map((key) => signs[key] ?? (key.length === 1 ? key.toUpperCase() : key))
    .join(apple ? '' : '+')

// The attribute tells a screen reader about the shortcut, so it names the key that is really there.
// An empty <kbd> in the button, in the label of the field or in the hint shows it to everyone else.
attribute('aria-keyshortcuts', (element, value) => {
  if (local(value) !== value) element.ariaKeyShortcuts = local(value)
  const hint = document.getElementById(element.getAttribute('interestfor') ?? '')
  for (const place of [element, hint, ...((element as HTMLInputElement).labels ?? [])]) {
    for (const kbd of place?.querySelectorAll('kbd:is(:empty, [aria-hidden])') ?? []) {
      kbd.textContent = hotkey(value.trim().split(/\s+/)[0]!)
      kbd.ariaHidden = 'true'
    }
  }
})

/** Every way to write what was pressed. */
function namesOf(event: KeyboardEvent) {
  const { code, altKey } = event
  const key = { ' ': 'space', '+': 'plus' }[event.key] ?? event.key.toLowerCase()
  const held = MODIFIERS.filter((name) => event.getModifierState(name))
  const write = (key: string, keys = held) => [...keys, key].join('+').toLowerCase()

  const names = [write(key)]
  // Shift is how many keyboards type a sign, so `?` is as good as `Shift+/`.
  if (/^([^\p{L}]|plus)$/u.test(key))
    names.push(
      write(
        key,
        held.filter((name) => name !== 'Shift'),
      ),
    )
  if (key === '?') names.push(write('/'))
  // Another alphabet, French digits and Option on a Mac type something else, but the key is the same
  // one. AltGr is there to type, so it is left alone.
  if (event.getModifierState('AltGraph') && !altKey) return names
  const digit = /^Digit(.)$/.exec(code)?.[1]
  const place = /^Key(.)$/.exec(code)?.[1] ?? { Comma: ',', Period: '.', BracketLeft: '[', BracketRight: ']' }[code]
  if (digit) names.push(write(digit))
  if (place && /[^ -~]|^dead$/.test(key)) names.push(write(place))
  return names
}

/** Keys that what has the focus needs for itself. */
function taken(target: HTMLElement, key: string, plain: boolean, names: string[]) {
  if (target.matches(FIELD) || target.isContentEditable)
    return plain
      ? !/^(F\d+|Escape)$/.test(key)
      : names.some((name) => /^(control|meta)\+(shift\+)?[acvxyz]$/.test(name))
  if (!plain) return false
  if (key === 'Enter' || key === ' ') return target.matches('a, button, summary, input')
  return /^(Arrow|Home|End)/.test(key) && Boolean(target.closest('[focusgroup], [type="radio"]'))
}

/**
 * Can be pressed now. So can an item of a closed menu, as in every app on a computer. But the menu of
 * a row has to be open, because only then it is clear which row is meant.
 */
function ready(element: Element) {
  if (element.matches(':disabled, [aria-disabled="true"], [inert] *')) return false
  const closed = element.closest(CLOSED)
  if (!closed) return element.checkVisibility()
  if (!element.closest(MENU) || element.closest('[hidden]')) return false
  const [button, another] = document.querySelectorAll(`[commandfor="${CSS.escape(closed.id)}"]`)
  return Boolean(button?.checkVisibility() && !another && !button.closest('li, tr'))
}

function press(event: KeyboardEvent) {
  if (event.defaultPrevented || event.repeat || event.isComposing) return
  const path = event.composedPath().filter((place) => place instanceof HTMLElement)
  const target = path[0] ?? document.body
  const { key, ctrlKey, metaKey, altKey } = event
  const names = namesOf(event)
  // Option is for typing on a Mac, as Shift is.
  const plain = !ctrlKey && !metaKey && (apple || !altKey)
  if (taken(target, key, plain, names)) return
  // Escape closes what is open first.
  if (key === 'Escape' && document.querySelector('[popover]:popover-open:not([popover="manual"]), select:open')) return

  const modal = target.closest('dialog:modal') ?? [...document.querySelectorAll('dialog:modal')].at(-1)
  const scope = (plain && target.closest(MENU)) || modal || document
  const single = plain && !altKey && key.length === 1
  const found = [...scope.querySelectorAll<HTMLElement>('[aria-keyshortcuts]')].filter(
    (element) =>
      element.ariaKeyShortcuts!.split(/\s+/).some((each) => names.includes(keysOf(each).join('+').toLowerCase())) &&
      ready(element) &&
      !(single && getComputedStyle(element).getPropertyValue('--single-keys').trim() === '0'),
  )
  // The closest to the focus wins, so a key in a list acts on the row that has the focus.
  const around = path.find((place) => found.some((element) => place.contains(element)))
  const near = found.filter((element) => !around || around.contains(element))
  const shown = near.filter((element) => !element.closest(CLOSED))
  const [element = near[0]] = shown
  if (!element) return
  event.preventDefault()
  // When it could be any of several, the first one gets the focus and the next press presses it.
  if (shown.length > 1 || element.matches(FIELD) || element.isContentEditable) element.focus()
  else element.click()
}
if (first('press/keys')) document.addEventListener('keydown', press)
