// Connect-time ARIA defaults on invokers (`schema.invokerDefaults`): an element that mounts lazily
// (`activate: 'interest'`) still exposes the right initial state on its buttons, such as
// `aria-pressed="false"` on a `--toggle` invoker, before its component loads. Only missing
// attributes are written, so the author's values and the component's later writes win.
import type { InvokerDefaults } from './types'

const SELECTOR = '[commandfor], [popovertarget]'

type Invoker = Element & { commandForElement?: Element | null; popoverTargetElement?: Element | null; command?: string }

/** Whether `node` targets `host` through `commandfor` or `popovertarget`, by reference or by id. */
function targets(node: Invoker, host: Element, attribute: 'commandfor' | 'popovertarget') {
  const reflected = attribute === 'commandfor' ? node.commandForElement : node.popoverTargetElement
  if (reflected !== undefined && reflected !== null) return reflected === host
  return !!host.id && node.getAttribute(attribute) === host.id
}

function commandOf(node: Invoker, host: Element) {
  if (node.hasAttribute('commandfor') && targets(node, host, 'commandfor')) {
    return (node.command || node.getAttribute('command') || '').toLowerCase()
  }
  if (node.hasAttribute('popovertarget') && targets(node, host, 'popovertarget')) {
    return node.getAttribute('popovertargetaction')?.toLowerCase() === 'hide' ? 'hide-popover' : 'toggle-popover'
  }
  return null
}

function apply(host: Element, defaults: InvokerDefaults) {
  const root = host.getRootNode()
  if (!(root instanceof Document || root instanceof ShadowRoot)) return
  for (const node of root.querySelectorAll(SELECTOR)) {
    if (node === host) continue
    const command = commandOf(node as Invoker, host)
    if (command === null) continue
    for (const attributes of [defaults['*'], defaults[command]]) {
      if (!attributes) continue
      for (const [name, value] of Object.entries(attributes)) if (!node.hasAttribute(name)) node.setAttribute(name, value)
    }
  }
}

/** Writes the defaults now, and again once the document has parsed (invokers after the host). */
export function applyInvokerDefaults(host: Element, defaults: InvokerDefaults) {
  apply(host, defaults)
  const doc = host.ownerDocument
  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', () => host.isConnected && apply(host, defaults), { once: true })
  }
}
