/**
 * `webui.dev/hotkeys`: keyboard shortcuts declared in markup.
 *
 * Any element with `aria-keyshortcuts` is activated when its shortcut is pressed: buttons, links and
 * other controls are clicked, text fields are focused. `Meta` means the platform command key (⌘ on
 * Apple platforms, Ctrl elsewhere).
 *
 * ```html
 * <button aria-keyshortcuts="Meta+K" commandfor="palette" command="show-modal">Search</button>
 * <input type="search" aria-keyshortcuts="/" aria-label="Filter">
 * <script type="module">
 *   import { init } from 'webui.dev/hotkeys'
 *   init()
 * </script>
 * ```
 *
 * - Single keys without Control, Meta or Alt are ignored while the user types in a field.
 * - Hidden, disabled (`disabled`, `aria-disabled="true"`) and inert elements are skipped, and so is
 *   everything outside the modal dialog that has focus. The first remaining element in document
 *   order wins.
 * - A `MutationObserver` keeps track of elements and attribute changes; the index is rebuilt lazily
 *   on the next key press after a change.
 * - `formatShortcut('Meta+K')` gives the label to show (`⌘K` or `Ctrl+K`), for tooltips and menus.
 */
import {
  eventShortcutIds,
  hasCommandModifier,
  isApplePlatform,
  isEditableTarget,
  parseShortcuts,
  resolveShortcut,
  shortcutId,
  type KeyShortcut,
} from '../controllers/hotkeys'

export {
  isApplePlatform,
  matchesShortcut,
  parseShortcut,
  parseShortcuts,
  type KeyShortcut,
  type ShortcutPlatform,
} from '../controllers/hotkeys'
export { formatShortcut } from '../controllers/hotkeys-format'

export interface HotkeysInit {
  /** Where to look for `aria-keyshortcuts`. Default `document`. */
  root?: Document | Element | ShadowRoot
  /** Match for Apple platforms (⌘) or the others (Ctrl). Default: detected. */
  apple?: boolean
}

interface Entry {
  element: Element
  shortcut: KeyShortcut
}

// explicit: set while listening
let destroyCurrent: (() => void) | undefined

/**
 * Starts listening. Calling it again while active does nothing (call `destroy()` first to change
 * options). Returns `destroy`.
 */
export function init(options: HotkeysInit = {}): () => void {
  if (destroyCurrent || typeof document === 'undefined') return destroy
  const root = options.root ?? document
  const doc = root instanceof Document ? root : root.ownerDocument
  const apple = options.apple ?? isApplePlatform()
  // explicit: null marks the index stale
  let index: Map<string, Entry[]> | null = null

  const build = () => {
    const next = new Map<string, Entry[]>()
    for (const element of root.querySelectorAll('[aria-keyshortcuts]')) {
      for (const shortcut of parseShortcuts(element.getAttribute('aria-keyshortcuts') ?? '')) {
        const resolved = resolveShortcut(shortcut, apple)
        const id = shortcutId(resolved)
        const entries = next.get(id) ?? []
        entries.push({ element, shortcut: resolved })
        next.set(id, entries)
      }
    }
    return next
  }

  const onKeydown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing || event.repeat) return
    // Modifier keys on their own are never shortcuts.
    if (['Alt', 'Control', 'Meta', 'Shift', 'AltGraph'].includes(event.key)) return
    // Changes from this same task have not reached the observer callback yet.
    if (observer.takeRecords().length) index = null
    index ??= build()
    const typing = isEditableTarget(event.composedPath()[0])
    const modal = topModal(doc)
    for (const id of eventShortcutIds(event)) {
      for (const { element, shortcut } of index.get(id) ?? []) {
        if (typing && !hasCommandModifier(shortcut)) continue
        if (!isActivatable(element, modal)) continue
        event.preventDefault()
        activate(element)
        return
      }
    }
  }

  const observer = new MutationObserver(() => (index = null))
  observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-keyshortcuts'] })
  doc.addEventListener('keydown', onKeydown)

  destroyCurrent = () => {
    observer.disconnect()
    doc.removeEventListener('keydown', onKeydown)
    index = null
  }
  return destroy
}

/** Stops listening and forgets every shortcut. */
export function destroy(): void {
  destroyCurrent?.()
  destroyCurrent = undefined
}

/** Text fields are focused; everything else (buttons, links, checkboxes, summaries) is clicked. */
function activate(element: HTMLElement) {
  if (isEditableTarget(element)) element.focus()
  else element.click()
}

function isActivatable(element: Element, modal: Element | null): element is HTMLElement {
  if (!(element instanceof HTMLElement) || !element.isConnected) return false
  if (element.matches(':disabled') || element.getAttribute('aria-disabled') === 'true') return false
  if (element.closest('[inert]') || (modal && !modal.contains(element))) return false
  return element.checkVisibility?.() ?? element.getClientRects().length > 0
}

/** The modal dialog everything else is inert behind: the one with focus, else the last one open. */
function topModal(doc: Document) {
  return doc.activeElement?.closest('dialog:modal') ?? [...doc.querySelectorAll('dialog:modal')].at(-1) ?? null
}
