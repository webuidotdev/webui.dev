import { afterEach, describe, expect, it } from 'vitest'
import { setDocumentRule } from '../../../src/controllers/document-rules'
import { cleanup, h } from './harness'

afterEach(cleanup)

let count = 0
/** A custom element whose state keys the rule, like our elements. */
function host() {
  const tag = `rule-host-${++count}`
  class RuleHost extends HTMLElement {
    readonly internals = this.attachInternals()
  }
  customElements.define(tag, RuleHost)
  const element = document.createElement(tag) as RuleHost
  return element
}

const sheetText = (root: Document | ShadowRoot) =>
  root.adoptedStyleSheets
    .flatMap((sheet) => [...sheet.cssRules])
    .map((rule) => rule.cssText)
    .join('\n')

describe('setDocumentRule', () => {
  it('writes a rule keyed by a host state in the host tree, and removes it', () => {
    const element = host()
    document.body.append(element)
    element.internals.states.add('anchor-1')
    setDocumentRule(element, 'anchor-1', 'color: rgb(1, 2, 3);')
    expect(getComputedStyle(element).color).toBe('rgb(1, 2, 3)')
    expect(sheetText(document)).toContain(':state(anchor-1)')
    setDocumentRule(element, 'anchor-1', null)
    expect(getComputedStyle(element).color).not.toBe('rgb(1, 2, 3)')
  })

  it('targets an element inside the host by id, and moves the rule when the target changes', () => {
    const element = host()
    const first = h('div', { id: 'first' })
    const second = h('div', { id: 'second' })
    element.append(first, second)
    document.body.append(element)
    element.internals.states.add('popup-1')
    setDocumentRule(element, 'popup-1', 'color: rgb(4, 5, 6);', { target: 'first' })
    expect(getComputedStyle(first).color).toBe('rgb(4, 5, 6)')
    setDocumentRule(element, 'popup-1', 'color: rgb(4, 5, 6);', { target: 'second' })
    expect(getComputedStyle(first).color).not.toBe('rgb(4, 5, 6)')
    expect(getComputedStyle(second).color).toBe('rgb(4, 5, 6)')
    setDocumentRule(element, 'popup-1', null)
    expect(getComputedStyle(second).color).not.toBe('rgb(4, 5, 6)')
  })

  it('follows a host into a shadow root and clears the rule it left behind', () => {
    const element = host()
    document.body.append(element)
    element.internals.states.add('anchor-2')
    setDocumentRule(element, 'anchor-2', 'color: rgb(7, 8, 9);')
    const outer = h('div')
    document.body.append(outer)
    const shadow = outer.attachShadow({ mode: 'open' })
    shadow.append(element)
    setDocumentRule(element, 'anchor-2', 'color: rgb(7, 8, 9);')
    expect(getComputedStyle(element).color).toBe('rgb(7, 8, 9)')
    expect(sheetText(document)).not.toContain(':state(anchor-2)')
    expect(sheetText(shadow)).toContain(':state(anchor-2)')
  })
})
