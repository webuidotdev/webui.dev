import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { buildFragment } from '../../src/dom'
import { defineElement, useElement } from '../../src/index'
import Probe from './fixtures/Probe.vue'
import { contextOf, declarations, probe, tick, uniqueTag } from './fixtures/probe'

afterEach(() => {
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

function defineProbe(extra: Partial<Parameters<typeof defineElement>[0]> = {}) {
  const El = defineElement({ tag: uniqueTag('x-life'), ...declarations, component: Probe, ...extra })
  El.define()
  return El
}

describe('static shadow template', () => {
  it('defaults to one pass-through slot, built once', () => {
    const El = defineProbe()
    const el = new El()
    expect(el.shadowRoot?.mode).toBe('open')
    expect(el.shadowRoot?.childNodes.length).toBe(0)
    document.body.append(el)
    expect(el.shadowRoot?.querySelectorAll('slot').length).toBe(1)
    el.remove()
    document.body.append(el)
    expect(el.shadowRoot?.querySelectorAll('slot').length).toBe(1)
  })

  it('builds mechanics nodes with DOM helpers and exposes them by part', () => {
    const El = defineProbe({
      parts: ['backdrop', 'track'],
      slots: ['handle'],
      template: ({ el, slot }) => [
        el('div', { part: 'backdrop', 'aria-hidden': 'true' }),
        el('div', { part: 'track' }, slot('handle'), slot()),
      ],
    })
    const el = new El()
    const text = document.createElement('p')
    text.textContent = 'Content'
    el.append(text)
    document.body.append(el)
    const context = contextOf(el)
    expect(context.part('track').querySelectorAll('slot').length).toBe(2)
    expect(context.part('backdrop').getAttribute('aria-hidden')).toBe('true')
    expect(() => context.part('missing')).toThrow(/no part "missing"/)
    expect(text.assignedSlot?.name).toBe('')
  })

  it('refuses inline event handler attributes in templates', () => {
    expect(() => buildFragment(({ el }) => [el('div', { onclick: 'alert(1)' })])).toThrow(/not allowed/)
    expect(buildFragment(({ el }) => [el('div', { 'data-one': 1, hidden: true, inert: false })]).firstChild).toSatisfy(
      (node: Element) => node.getAttribute('data-one') === '1' && node.hasAttribute('hidden') && !node.hasAttribute('inert'),
    )
  })
})

describe('mechanics CSS', () => {
  it('adopts one shared constructable sheet per definition', () => {
    const El = defineProbe({ mechanics: ':host { display: block; overscroll-behavior: contain; }' })
    const a = new El()
    const b = new El()
    document.body.append(a, b)
    const [sheetA] = a.shadowRoot!.adoptedStyleSheets
    const [sheetB] = b.shadowRoot!.adoptedStyleSheets
    expect(sheetA).toBeDefined()
    expect(sheetA).toBe(sheetB)
    expect(getComputedStyle(a).display).toBe('block')
    // Outer author styles beat :host rules.
    a.style.display = 'grid'
    expect(getComputedStyle(a).display).toBe('grid')
    expect(a.shadowRoot!.querySelector('style')).toBeNull()
  })

  it('adopts documentMechanics once for many instances, inside @layer ui.mechanics', () => {
    const marker = uniqueTag('x-doc')
    const El = defineProbe({ tag: marker, documentMechanics: `${marker} > p { text-indent: 7px; }` })
    const elements = Array.from({ length: 5 }, () => {
      const el = new El()
      el.append(document.createElement('p'))
      return el
    })
    document.body.append(...elements)
    const layered = document.adoptedStyleSheets.filter((sheet) =>
      [...sheet.cssRules].some(
        (rule) => rule instanceof CSSLayerBlockRule && rule.name === 'ui.mechanics' && rule.cssText.includes(marker),
      ),
    )
    expect(layered.length).toBe(1)
    expect(getComputedStyle(elements[0]!.firstElementChild!).textIndent).toBe('7px')
  })

  it('adopts documentMechanics into the shadow root an element lives in', () => {
    const marker = uniqueTag('x-doc')
    const El = defineProbe({ tag: marker, documentMechanics: `${marker} { outline-style: dashed; }` })
    const host = document.createElement('div')
    const shadow = host.attachShadow({ mode: 'open' })
    const el = new El()
    shadow.append(el)
    document.body.append(host)
    expect(shadow.adoptedStyleSheets.length).toBe(1)
    expect(getComputedStyle(el).outlineStyle).toBe('dashed')
  })
})

describe('connection lifecycle', () => {
  it('keeps working after detach and reattach', async () => {
    const El = defineProbe()
    const el = new El()
    document.body.append(el)
    const record = probe(el)
    expect(record.setups).toBe(1)
    contextOf(el).state('open', true)

    el.remove()
    await tick()
    expect(record.unmounts).toBe(1)
    expect(el.matches(':state(open)')).toBe(false)

    document.body.append(el)
    expect(record.setups).toBe(2)
    el.dispatchEvent(new CommandEvent('command', { command: '--x' }))
    expect(record.x.length).toBe(1)
    contextOf(el).state('open', true)
    expect(el.matches(':state(open)')).toBe(true)
  })

  it('keeps the app when removed and inserted in the same task', async () => {
    const El = defineProbe()
    const el = new El()
    const other = document.createElement('section')
    document.body.append(el, other)
    other.append(el)
    await tick()
    expect(probe(el).setups).toBe(1)
    expect(probe(el).unmounts).toBe(0)
  })

  it.runIf('moveBefore' in Element.prototype)('keeps the app mounted through moveBefore()', async () => {
    const El = defineProbe()
    const el = new El()
    const other = document.createElement('section')
    document.body.append(el, other)
    contextOf(el).state('open', true)
    other.moveBefore(el, null)
    await tick()
    expect(el.parentElement).toBe(other)
    expect(probe(el).setups).toBe(1)
    expect(probe(el).unmounts).toBe(0)
    expect(el.matches(':state(open)')).toBe(true)
  })

  it('does not re-run setup or change props on host style, class, data-* and ARIA writes', async () => {
    const El = defineProbe({ props: { open: { type: Boolean }, label: { type: String, default: 'x' } } })
    const el = new El()
    document.body.append(el)
    const before = { ...contextOf(el).props }
    el.style.color = 'red'
    el.dataset.state = 'busy'
    el.className = 'author'
    el.setAttribute('aria-label', 'Name')
    el.id = 'renamed'
    await tick()
    expect(El.observedAttributes).toEqual(['open', 'label'])
    expect(probe(el).setups).toBe(1)
    expect(probe(el).unmounts).toBe(0)
    expect({ ...contextOf(el).props }).toEqual(before)
  })

  it('gives every instance unique useId() values, stable across remounts', async () => {
    const El = defineProbe()
    const a = new El()
    const b = new El()
    document.body.append(a, b)
    const [idA] = probe(a).ids
    const [idB] = probe(b).ids
    expect(idA).toMatch(new RegExp(`^${El.tag}-\\d+-`))
    expect(idA).not.toBe(idB)
    a.remove()
    await tick()
    document.body.append(a)
    expect(probe(a).ids).toEqual([idA, idA])
  })

  it('clears states and host styles on unmount', async () => {
    const El = defineProbe()
    const el = new El()
    document.body.append(el)
    const context = contextOf(el)
    context.state('busy', true)
    context.setVar('--gap', '4px')
    el.remove()
    await tick()
    document.body.append(el)
    expect(el.matches(':state(busy)')).toBe(false)
    expect(getComputedStyle(el).getPropertyValue('--gap')).toBe('')
  })

  it('logs component errors with the tag', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const El = defineProbe({
      component: defineComponent({
        setup() {
          throw new Error('boom')
        },
        render: () => null,
      }),
    })
    document.body.append(new El())
    expect(error).toHaveBeenCalled()
    expect(String(error.mock.calls[0]![0])).toContain(`[${El.tag}]`)
    expect(error.mock.calls[0]![1]).toBeInstanceOf(Error)
  })

  it('sets the default role through ElementInternals', () => {
    const El = defineProbe({ role: 'toolbar' })
    const el = new El()
    document.body.append(el)
    expect(contextOf(el).internals.role).toBe('toolbar')
    expect(el.hasAttribute('role')).toBe(false)
  })
})

describe('definition', () => {
  it('defines once, and defines renamed copies on request', () => {
    const El = defineElement({ tag: uniqueTag('x-def'), ...declarations, component: Probe })
    El.define()
    expect(() => El.define()).not.toThrow()
    expect(customElements.get(El.tag)).toBe(El)
    const renamed = uniqueTag('x-renamed')
    El.define(renamed)
    const Renamed = customElements.get(renamed)!
    expect(Renamed).not.toBe(El)
    const el = new Renamed()
    expect(el).toBeInstanceOf(El)
    document.body.append(el)
    expect(probe(el).setups).toBe(1)
    expect(probe(el).ids[0]).toMatch(new RegExp(`^${renamed}-`))
  })

  it('exposes the schema and tag as static members', () => {
    const El = defineElement({ tag: uniqueTag('x-static'), ...declarations, description: 'A fixture.' })
    expect(El.schema.description).toBe('A fixture.')
    expect(El.tag).toBe(El.schema.tag)
    expect(El.name).toMatch(/^XStatic/)
  })

  it('throws when useElement() runs outside an element', () => {
    expect(() => useElement()).toThrow(/defineElement/)
  })
})
