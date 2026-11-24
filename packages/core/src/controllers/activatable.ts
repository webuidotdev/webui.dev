/**
 * Who may be activated from outside a pointer press or the focused key: `webui.dev/hotkeys` and
 * `webui.dev/tools` click an element only when a person could use it right now.
 */

/** The modal dialog everything else is inert behind: the one with focus, else the last one open. */
export function topModal(doc: Document) {
  return doc.activeElement?.closest('dialog:modal') ?? [...doc.querySelectorAll('dialog:modal')].at(-1) ?? null
}

/** True for a connected, enabled, rendered element that is neither inert nor behind `modal`. */
export function isActivatable(element: Element, modal: Element | null): element is HTMLElement {
  if (!(element instanceof HTMLElement) || !element.isConnected) return false
  if (element.matches(':disabled') || element.getAttribute('aria-disabled') === 'true') return false
  if (element.closest('[inert]') || (modal && !modal.contains(element))) return false
  return element.checkVisibility?.() ?? element.getClientRects().length > 0
}
