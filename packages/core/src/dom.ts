import type { ElementSchema, TemplateAttributes, TemplateChild, TemplateHelpers } from './types'

function el(tag: string, attributes?: TemplateAttributes | null, ...children: TemplateChild[]) {
  const node = document.createElement(tag)
  for (const [name, value] of Object.entries(attributes ?? {})) {
    if (value === false || value === null || value === undefined) continue
    if (/^on/i.test(name) && name.toLowerCase() in HTMLElement.prototype) {
      throw new TypeError(`Template attribute "${name}" is not allowed: add listeners in the component`)
    }
    node.setAttribute(name, value === true ? '' : String(value))
  }
  // `append` turns strings into text nodes, so template text is never parsed as HTML.
  for (const child of children) node.append(...(typeof child === 'string' || child instanceof Node ? [child] : child))
  return node
}

function slot(name?: string, attributes?: TemplateAttributes | null) {
  return el('slot', name ? { ...attributes, name } : attributes) as HTMLSlotElement
}

export const templateHelpers: TemplateHelpers = { el, slot } as TemplateHelpers

/** Builds the static shadow template once; instances clone it. */
export function buildFragment(template: ElementSchema['template']) {
  const nodes = template ? template(templateHelpers) : slot()
  const fragment = document.createDocumentFragment()
  fragment.append(...(nodes instanceof Node ? [nodes] : nodes))
  return fragment
}

export function createSheet(css: string) {
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(css)
  return sheet
}

export function adopt(root: Document | ShadowRoot, sheet: CSSStyleSheet) {
  // Constructed sheets belong to this document; a node adopted into another document (an iframe) skips them.
  const owner = root instanceof Document ? root : root.ownerDocument
  if (owner !== document || root.adoptedStyleSheets.includes(sheet)) return
  root.adoptedStyleSheets.push(sheet)
}
