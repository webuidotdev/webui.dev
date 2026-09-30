// Shortcut labels for display: `formatShortcut('Meta+K')` is `⌘K` on Apple platforms and `Ctrl+K`
// elsewhere. Separate from matching (hotkeys.ts), so elements that only listen for key presses
// don't load the label tables; hotkeys.ts re-exports it.
import { isApplePlatform, parseShortcuts, resolveShortcut, type ShortcutPlatform } from './hotkeys'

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
