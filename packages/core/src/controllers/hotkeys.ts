import { toValue, watch, type MaybeRefOrGetter } from 'vue'

/**
 * One key combination, as written in `aria-keyshortcuts` (`Meta+K`, `Control+Shift+P`, `Alt+ArrowDown`,
 * `Shift+Plus`, `/`). `Meta` means the platform's command key: ⌘ on Apple platforms, Ctrl elsewhere.
 */
export interface KeyShortcut {
  /** The key, normalized: lower case, `' '` for Space, `'+'` for Plus. */
  readonly key: string
  /** The key as written, for display. */
  readonly name: string
  readonly alt: boolean
  readonly control: boolean
  readonly meta: boolean
  readonly shift: boolean
}

export interface ShortcutPlatform {
  /** Format and match for Apple platforms (⌘) or the others (Ctrl). Default: detected. */
  apple?: boolean
}

// explicit: looked up with any word of a combination
const MODIFIERS: Partial<Record<string, 'alt' | 'control' | 'meta' | 'shift'>> = {
  alt: 'alt',
  option: 'alt',
  control: 'control',
  ctrl: 'control',
  meta: 'meta',
  cmd: 'meta',
  command: 'meta',
  shift: 'shift',
}

// explicit: looked up with any key name
const KEY_ALIASES: Partial<Record<string, string>> = {
  space: ' ',
  spacebar: ' ',
  plus: '+',
  esc: 'escape',
  up: 'arrowup',
  down: 'arrowdown',
  left: 'arrowleft',
  right: 'arrowright',
  del: 'delete',
  return: 'enter',
}

/** Key labels: [Apple, others]. */
// explicit: looked up with any key name
const KEY_LABELS: Partial<Record<string, readonly [string, string]>> = {
  arrowup: ['↑', '↑'],
  arrowdown: ['↓', '↓'],
  arrowleft: ['←', '←'],
  arrowright: ['→', '→'],
  enter: ['↩', 'Enter'],
  escape: ['⎋', 'Esc'],
  backspace: ['⌫', 'Backspace'],
  delete: ['⌦', 'Del'],
  tab: ['⇥', 'Tab'],
  ' ': ['Space', 'Space'],
  '+': ['+', 'Plus'],
  pageup: ['⇞', 'PgUp'],
  pagedown: ['⇟', 'PgDn'],
  home: ['↖', 'Home'],
  end: ['↘', 'End'],
  capslock: ['⇪', 'Caps Lock'],
}

const parsed = new Map<string, KeyShortcut | null>()

/** Parses one combination. Returns `null` for an empty or modifier-only string. */
export function parseShortcut(value: string): KeyShortcut | null {
  const text = value.trim()
  if (parsed.has(text)) return parsed.get(text) ?? null
  // "Control++" spells the plus key literally; aria-keyshortcuts writes it "Plus".
  const parts = text.endsWith('++') || text === '+' ? [...text.slice(0, -1).split('+').slice(0, -1), '+'] : text.split('+')
  const shortcut = { key: '', name: '', alt: false, control: false, meta: false, shift: false }
  for (const part of parts) {
    const modifier = MODIFIERS[part.toLowerCase()]
    if (modifier) shortcut[modifier] = true
    else if (part) {
      shortcut.name = part
      shortcut.key = normalizeKey(part)
    }
  }
  // Frozen: parsed combinations are cached and shared.
  const result = shortcut.key ? Object.freeze(shortcut) : null
  parsed.set(text, result)
  return result
}

/** Parses an `aria-keyshortcuts` value: alternatives separated by spaces. */
export function parseShortcuts(value: string): KeyShortcut[] {
  return value
    .split(/\s+/)
    .map(parseShortcut)
    .filter((shortcut) => shortcut !== null)
}

/** Whether the user agent runs on macOS, iOS or iPadOS. */
export function isApplePlatform() {
  const navigator = globalThis.navigator as (Navigator & { userAgentData?: { platform?: string } }) | undefined
  const platform = navigator?.userAgentData?.platform || navigator?.platform || navigator?.userAgent || ''
  return /mac|iphone|ipad|ipod/i.test(platform)
}

/**
 * The combination as users read it on their platform: `formatShortcut('Meta+K')` is `⌘K` on Apple
 * platforms and `Ctrl+K` elsewhere; `Control+Shift+P` is `⌃⇧P` or `Ctrl+Shift+P`. For a list of
 * alternatives, the first one is formatted.
 */
export function formatShortcut(value: string, { apple = isApplePlatform() }: ShortcutPlatform = {}) {
  const [first] = parseShortcuts(value)
  if (!first) return ''
  const shortcut = resolveShortcut(first, apple)
  const key =
    KEY_LABELS[shortcut.key]?.[apple ? 0 : 1] ??
    (shortcut.name.length === 1 ? shortcut.name.toUpperCase() : shortcut.name)
  if (apple) {
    return `${shortcut.control ? '⌃' : ''}${shortcut.alt ? '⌥' : ''}${shortcut.shift ? '⇧' : ''}${shortcut.meta ? '⌘' : ''}${key}`
  }
  const modifiers = [shortcut.control && 'Ctrl', shortcut.alt && 'Alt', shortcut.shift && 'Shift', shortcut.meta && 'Meta']
  return [...modifiers.filter(Boolean), key].join('+')
}

/** Whether `event` is `shortcut` (a string in `aria-keyshortcuts` syntax, or a parsed combination). */
export function matchesShortcut(
  event: KeyboardEvent,
  shortcut: string | KeyShortcut,
  { apple = isApplePlatform() }: ShortcutPlatform = {},
) {
  const combination = typeof shortcut === 'string' ? parseShortcut(shortcut) : shortcut
  return !!combination && eventShortcutIds(event).includes(shortcutId(resolveShortcut(combination, apple)))
}

/**
 * Identity of a combination for lookups, after platform mapping (`Meta` is Control off Apple platforms).
 * Two combinations are the same key press when their ids are equal.
 */
export function shortcutId(shortcut: KeyShortcut) {
  const modifiers = [shortcut.alt && 'alt', shortcut.control && 'control', shortcut.meta && 'meta', shortcut.shift && 'shift']
  return [...modifiers.filter(Boolean), shortcut.key].join('+')
}

/** The platform-mapped combination: off Apple platforms, `Meta` becomes Control. */
export function resolveShortcut(shortcut: KeyShortcut, apple: boolean): KeyShortcut {
  return !apple && shortcut.meta && !shortcut.control ? { ...shortcut, meta: false, control: true } : shortcut
}

/**
 * Ids the key press can stand for. Besides the key value, Latin letters and digits also match by their
 * physical key, for layouts where the key value is another script and for Option on macOS (Option+K
 * types "˚"). Symbols also match without Shift, since Shift is how many layouts type them ("?").
 */
export function eventShortcutIds(event: KeyboardEvent) {
  const base = { name: '', alt: event.altKey, control: event.ctrlKey, meta: event.metaKey, shift: event.shiftKey }
  const key = normalizeKey(event.key)
  const keys = [key]
  const physical = /^Key([A-Z])$|^Digit(\d)$/.exec(event.code)
  const letter = physical?.[1] ?? physical?.[2]
  if (letter && !/^[a-z0-9]$/.test(key)) keys.push(letter.toLowerCase())
  return keys.flatMap((candidate) => {
    const exact = shortcutId({ ...base, key: candidate })
    const symbol = event.shiftKey && /^[^\p{L}\p{N}\s]$/u.test(candidate)
    return symbol ? [exact, shortcutId({ ...base, shift: false, key: candidate })] : [exact]
  })
}

/** Whether typing into `target` inserts text, so single-key shortcuts must not fire. */
export function isEditableTarget(target: EventTarget | null | undefined) {
  if (!(target instanceof Element)) return false
  if (target instanceof HTMLElement && target.isContentEditable) return true
  return target.matches(
    'textarea, select, input:not([type=button], [type=submit], [type=reset], [type=checkbox], [type=radio], [type=range], [type=color], [type=file], [type=image])',
  )
}

/** Whether a combination carries a command modifier (Control, Meta, Alt), so it may fire while typing. */
export function hasCommandModifier(shortcut: KeyShortcut) {
  return shortcut.alt || shortcut.control || shortcut.meta
}

export type HotkeyMap = Record<string, (event: KeyboardEvent) => void>

export interface HotkeysOptions extends ShortcutPlatform {
  /** Where to listen. Default `document`. */
  target?: MaybeRefOrGetter<EventTarget | null | undefined>
  /** Skip combinations without a command modifier while the user types in a field. Default `true`. */
  ignoreEditable?: boolean
  /** Also fire for auto-repeated key presses. Default `false`. */
  repeat?: boolean
}

/**
 * Keyboard shortcuts for an element: `{ 'Meta+K': open, 'Escape Shift+Escape': close }`.
 *
 * Keys use `aria-keyshortcuts` syntax; space-separated alternatives share a handler. The first matching
 * handler runs and the key press is `preventDefault()`ed. Presses already handled (`defaultPrevented`),
 * IME composition and auto-repeat are skipped. The `webui.dev/hotkeys` module does the same for markup.
 */
export function useHotkeys(map: MaybeRefOrGetter<HotkeyMap>, options: HotkeysOptions = {}) {
  const onKeydown = (event: Event) => {
    if (!(event instanceof KeyboardEvent) || event.defaultPrevented || event.isComposing) return
    if (event.repeat && !options.repeat) return
    const apple = options.apple ?? isApplePlatform()
    const ids = eventShortcutIds(event)
    const typing = (options.ignoreEditable ?? true) && isEditableTarget(event.composedPath()[0])
    for (const [shortcuts, handler] of Object.entries(toValue(map))) {
      for (const shortcut of parseShortcuts(shortcuts)) {
        const combination = resolveShortcut(shortcut, apple)
        if (!ids.includes(shortcutId(combination)) || (typing && !hasCommandModifier(combination))) continue
        event.preventDefault()
        handler(event)
        return
      }
    }
  }

  watch(
    () => toValue(options.target) ?? (typeof document === 'undefined' ? null : document),
    (target, _, onCleanup) => {
      if (!target) return
      target.addEventListener('keydown', onKeydown)
      onCleanup(() => target.removeEventListener('keydown', onKeydown))
    },
    { immediate: true },
  )
}

function normalizeKey(key: string) {
  const lower = key.toLowerCase()
  return KEY_ALIASES[lower] ?? lower
}
