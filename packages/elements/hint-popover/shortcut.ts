// The shortcut part: a trigger's aria-keyshortcuts, formatted for the platform, in a <kbd> the
// element owns. Loaded with the first trigger that has aria-keyshortcuts, so hints without
// shortcuts never download the key label tables.
import { formatShortcut } from '@ui/core'

/** The shortcut nodes this element added, as opposed to ones the author wrote. */
export const ownShortcuts = new WeakSet<Node>()

/** Shows `keys` (an aria-keyshortcuts value) in the hint, or removes the element's node when empty. */
export function showShortcut(host: HTMLElement, keys: string | undefined) {
  const label = keys ? formatShortcut(keys) : ''
  const existing = host.querySelector(':scope > [data-part="shortcut"]')
  // One the author wrote stays theirs.
  if (existing && !ownShortcuts.has(existing)) return
  if (!label) {
    existing?.remove()
    return
  }
  let node = existing
  if (!node) {
    node = document.createElement('span')
    node.setAttribute('data-part', 'shortcut')
    // The trigger's aria-keyshortcuts already announces it, and glyphs such as ⌘ ⌃ ⌥ read badly:
    // the description keeps the hint's words only. The space keeps them apart wherever a hidden
    // hint's text is read whole.
    node.setAttribute('aria-hidden', 'true')
    node.append(' ')
    ownShortcuts.add(node)
  }
  let kbd = node.querySelector('kbd')
  if (!kbd) {
    kbd = node.appendChild(document.createElement('kbd'))
    // Keys read left to right in every language: isolated, so ⌘K doesn't turn into K⌘ in RTL.
    kbd.setAttribute('dir', 'ltr')
  }
  if (kbd.textContent !== label) kbd.textContent = label
  if (node.parentNode !== host || node.nextSibling) host.append(node)
}
