/**
 * Rules that must live in document scope, keyed by a custom state of a host
 * (docs/contracts/element-api.md §3.10). Anchor names are tree-scoped: `position-anchor: --name`
 * written in a shadow `:host` rule never finds the `anchor-name` on a light-DOM node, while a
 * document rule does. The same goes for author nodes an element positions (a combo box's popup).
 *
 * One adopted sheet per root node holds every rule, inside `@layer ui.mechanics`, and every change
 * rebuilds it with `replaceSync()` (WebKit ignores in-place value changes in adopted sheets, §3.9).
 */

export interface DocumentRuleOptions {
  /**
   * The id of an element inside the host the rule applies to, instead of the host itself:
   * `tag:state(key) #id`. Changing it moves the rule.
   */
  target?: string
}

interface Rules {
  sheet: CSSStyleSheet
  rules: Map<string, string>
}

type Root = Document | ShadowRoot

const roots = new WeakMap<Root, Rules>()
/** Per host and key: the selector written and the root it was written to, so a move clears it there. */
const written = new WeakMap<Element, Map<string, { root: Root; selector: string }>>()

/**
 * Sets (or with `null` removes) `declarations` for `host` while it has `:state(key)`. The
 * selector names the host's own tag, so a state key of another element can't match it. Declare
 * the state family in `schema.states` (for example `anchor-*`).
 *
 * @example setDocumentRule(host, 'anchor-3', 'position-anchor: --anchor-3;')
 */
export function setDocumentRule(host: Element, key: string, declarations: string | null, options: DocumentRuleOptions = {}) {
  const current = host.getRootNode()
  const attached = current instanceof Document || current instanceof ShadowRoot ? current : null
  const selector = `${host.localName}:state(${key})${options.target ? ` #${CSS.escape(options.target)}` : ''}`
  let byKey = written.get(host)
  const previous = byKey?.get(key)
  // Moved to another tree, detached, or aimed at another target: the old rule goes.
  if (previous && (previous.root !== attached || previous.selector !== selector || declarations === null)) {
    byKey?.delete(key)
    write(previous.root, previous.selector, null)
  }
  if (!attached || declarations === null) return
  if (!byKey) written.set(host, (byKey = new Map()))
  byKey.set(key, { root: attached, selector })
  write(attached, selector, declarations)
}

function write(root: Root, selector: string, declarations: string | null) {
  let entry = roots.get(root)
  if (!entry) {
    if (declarations === null) return
    entry = { sheet: new CSSStyleSheet(), rules: new Map() }
    roots.set(root, entry)
  }
  const { sheet, rules } = entry
  if (declarations === null) {
    if (!rules.delete(selector)) return
  } else if (rules.get(selector) === declarations) return
  else rules.set(selector, declarations)
  sheet.replaceSync(`@layer ui.mechanics {\n${[...rules].map(([name, body]) => `  ${name} { ${body} }`).join('\n')}\n}`)
  // Constructed sheets only apply in their own document; adopt once, keep the author's sheets first.
  const owner = root instanceof Document ? root : root.ownerDocument
  if (owner === document && !root.adoptedStyleSheets.includes(sheet)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet]
}
