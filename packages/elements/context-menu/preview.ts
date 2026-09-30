// The preview of a long-pressed item: a copy of it that looks the same outside its list. The copy
// is the element's own node (the documented exception in docs/contracts/element-api.md §1.1): ids,
// names and anything that would act on its own are removed, it is inert, and the computed look of
// each node is written onto the copy, since the page's selectors (`.files li .name`) no longer
// match it once it sits in the menu. Single-property CSSOM writes, which a strict CSP allows.

/** What the copy keeps of each node's computed style: box, type, color and layout, not motion. */
const PROPERTIES = [
  'box-sizing',
  'display',
  'width',
  'height',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'border-top-width',
  'border-right-width',
  'border-bottom-width',
  'border-left-width',
  'border-top-style',
  'border-right-style',
  'border-bottom-style',
  'border-left-style',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'border-top-left-radius',
  'border-top-right-radius',
  'border-bottom-right-radius',
  'border-bottom-left-radius',
  'background-color',
  'background-image',
  'background-size',
  'background-position',
  'background-repeat',
  'color',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'font-variant-numeric',
  'line-height',
  'letter-spacing',
  'text-align',
  'text-transform',
  'text-decoration-line',
  'text-overflow',
  'white-space',
  'overflow-x',
  'overflow-y',
  'opacity',
  'flex-direction',
  'flex-wrap',
  'flex-grow',
  'flex-shrink',
  'flex-basis',
  'align-items',
  'align-self',
  'justify-content',
  'row-gap',
  'column-gap',
  'grid-template-columns',
  'grid-template-rows',
  'grid-column-start',
  'grid-column-end',
  'grid-row-start',
  'grid-row-end',
  'object-fit',
  'object-position',
  'vertical-align',
  'list-style-type',
  'fill',
  'stroke',
  'stroke-width',
] as const

/** A copy past this many nodes keeps the page's styles only: previews are rows, cards and photos. */
const MAX_STYLED = 400
/** Nothing in the copy acts on its own: no second popover, dialog or context menu, no media playing. */
const REMOVED = 'script, template, dialog, [popover], context-menu, iframe'

/** A copy of `target` for the preview: same look, no ids, inert. */
export function copyOf(target: Element): Element {
  const copy = target.cloneNode(true) as Element
  const sources = [target, ...target.querySelectorAll('*')]
  const copies = [copy, ...copy.querySelectorAll('*')]
  if (sources.length <= MAX_STYLED) {
    for (let index = 0; index < copies.length; index++) {
      const node = copies[index]
      const source = sources[index]
      if (!node || !source || !('style' in node) || !(node.style instanceof CSSStyleDeclaration)) continue
      const computed = getComputedStyle(source)
      for (const property of PROPERTIES) node.style.setProperty(property, computed.getPropertyValue(property))
      node.style.setProperty('transition', 'none')
      node.style.setProperty('animation', 'none')
    }
  }
  for (const node of copy.querySelectorAll(REMOVED)) node.remove()
  for (const node of [copy, ...copy.querySelectorAll('*')]) {
    node.removeAttribute('id')
    node.removeAttribute('autofocus')
    // A copied radio button would join the original's group and uncheck it.
    if (node.localName === 'input' || node.localName === 'select' || node.localName === 'textarea' || node.localName === 'button') {
      node.removeAttribute('name')
      node.removeAttribute('form')
    }
    if (node.localName === 'video' || node.localName === 'audio') node.removeAttribute('autoplay')
  }
  // The copy fills the preview, which the element sizes to the target, whatever its classes say
  // about its size and place in the list.
  if ('style' in copy && copy.style instanceof CSSStyleDeclaration) {
    const fill: Record<string, string> = {
      margin: '0',
      width: '100%',
      height: '100%',
      'min-width': '0',
      'min-height': '0',
      'max-width': 'none',
      'max-height': 'none',
      position: 'static',
      translate: 'none',
      scale: 'none',
      rotate: 'none',
      transform: 'none',
    }
    for (const [property, value] of Object.entries(fill)) copy.style.setProperty(property, value, 'important')
  }
  copy.setAttribute('inert', '')
  return copy
}
