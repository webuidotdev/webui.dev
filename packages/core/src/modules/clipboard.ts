// Clipboard: copy text, an element's text or rich data, inside the gesture that asked for it.
//
//   import { copy } from 'webui.dev/clipboard'
//   button.addEventListener('click', async () => report(await copy(document.querySelector('#snippet'))))
//
// The Async Clipboard API comes first (secure contexts, and it can be refused). For an element, the
// fallback selects its text in place and asks the browser to copy the selection; when even that
// fails, the text stays selected, so Ctrl+C or the system menu finishes the job. Nothing is added
// to the page. Report the outcome where people can see and hear it (copy-button does).

/** How a copy went: through the clipboard API, through the selection, or not at all. */
export type CopyOutcome = 'copied' | 'selected' | 'failed'

/** The text a copy of `node` takes: a field's value, else the rendered text (line breaks kept). */
export function textOf(node: Element) {
  if (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement) return node.value
  return node instanceof HTMLElement ? node.innerText.trim() : (node.textContent ?? '').trim()
}

/**
 * Copies a string, or the text of an element. Call it from the event handler of a press: browsers
 * allow clipboard writes only during a user activation.
 */
export async function copy(source: string | Element): Promise<CopyOutcome> {
  const text = typeof source === 'string' ? source : textOf(source)
  if (!text) return 'failed'
  try {
    await navigator.clipboard.writeText(text)
    return 'copied'
  } catch {
    return typeof source === 'string' ? 'failed' : copySelection(source)
  }
}

/**
 * Copies several representations at once (`{ 'text/plain': …, 'text/html': … }`), so a paste into
 * a rich editor keeps the formatting and a plain field gets the text. Falls back to the plain text.
 */
export async function copyData(data: Record<string, string | Blob>): Promise<CopyOutcome> {
  try {
    await navigator.clipboard.write([new ClipboardItem(data)])
    return 'copied'
  } catch {
    const plain = data['text/plain']
    return typeof plain === 'string' ? copy(plain) : 'failed'
  }
}

/** Selects the element's text and asks the browser to copy it; leaves it selected when that fails. */
function copySelection(node: Element): CopyOutcome {
  const selection = document.getSelection()
  const field = node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement ? node : null
  const previous = selection && selection.rangeCount ? selection.getRangeAt(0).cloneRange() : null
  if (field) field.select()
  else selection?.selectAllChildren(node)
  let copied = false
  try {
    // Deprecated, but the only path to the clipboard where the API is missing or refused.
    copied = document.execCommand('copy')
  } catch {
    copied = false
  }
  if (!copied) return 'selected'
  // Put the person's own selection back.
  if (field) field.setSelectionRange(field.selectionEnd, field.selectionEnd)
  else if (selection) {
    selection.removeAllRanges()
    if (previous) selection.addRange(previous)
  }
  return 'copied'
}
