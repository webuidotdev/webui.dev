import { afterEach, describe, expect, expectTypeOf, it } from 'vitest'
import { nextTick, watchEffect } from '../../src/reactivity'
import { defineElement, type PropType, type PropsOf } from '../../src/index'
import Probe from './fixtures/probe-behavior'
import { contextOf, declarations, uniqueTag } from './fixtures/probe'

afterEach(() => document.body.replaceChildren())

function defineProps(tag = uniqueTag('x-props')) {
  return defineElement({
    tag,
    ...declarations,
    props: {
      detents: { type: String, default: 'medium large' },
      side: { type: String as PropType<'top' | 'bottom'>, default: 'bottom' },
      detent: { type: String, default: '', reflect: true },
      open: { type: Boolean },
      dismissible: { type: Boolean, default: true },
      count: { type: Number, default: 1 },
      matchWidth: { type: Boolean, reflect: false },
      closeLabel: { type: String, attribute: 'label-close', default: 'Close' },
      secret: { type: String, attribute: false },
      items: { type: Array, default: () => [] },
      config: { type: Object as PropType<{ size: number }> },
    },
    component: { setup: Probe },
  })
}

type PropsElement = InstanceType<ReturnType<typeof defineProps>>

function create(tag: string, attributes: Record<string, string> = {}) {
  const el = document.createElement(tag) as PropsElement
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value)
  return el
}

describe('prototype accessors', () => {
  it('exist on the prototype, so properties work before connect', () => {
    const El = defineProps()
    El.define()
    const el = create(El.tag)
    expect(Object.hasOwn(El.prototype, 'detents')).toBe(true)
    expect('detents' in el).toBe(true)
    expect('items' in el).toBe(true)
    expect(el.detents).toBe('medium large')
    el.detents = 'small'
    el.items = [1, 2]
    document.body.append(el)
    expect(el.detents).toBe('small')
    expect(contextOf(el).props.detents).toBe('small')
    expect(contextOf(el).props.items).toEqual([1, 2])
  })

  it('infers prop types from the schema', () => {
    const El = defineProps()
    El.define()
    const el = new El()
    expectTypeOf(el.detents).toEqualTypeOf<string>()
    expectTypeOf(el.side).toEqualTypeOf<'top' | 'bottom'>()
    expectTypeOf(el.open).toEqualTypeOf<boolean>()
    expectTypeOf(el.count).toEqualTypeOf<number>()
    expectTypeOf(el.items).toEqualTypeOf<unknown[]>()
    expectTypeOf(el.config).toEqualTypeOf<{ size: number } | null>()
    expectTypeOf<PropsOf<typeof El>['side']>().toEqualTypeOf<'top' | 'bottom'>()
    expectTypeOf(El.tag).toBeString()
    // The HTMLElementTagNameMap augmentation in fixtures/typed/schema.ts types createElement().
    expectTypeOf(document.createElement('typed-element').items).toEqualTypeOf<string[]>()
  })
})

describe('properties set before upgrade', () => {
  it('are captured, deleted and replayed through the accessors', () => {
    const tag = uniqueTag('x-late')
    const el = create(tag) as PropsElement & Record<string, unknown>
    el.detents = 'small'
    el.open = true
    el.items = ['a']
    document.body.append(el)
    expect(Object.hasOwn(el, 'detents')).toBe(true)

    const El = defineProps(tag)
    El.define()
    expect(el).toBeInstanceOf(El)
    expect(Object.hasOwn(el, 'detents')).toBe(false)
    expect(Object.hasOwn(el, 'open')).toBe(false)
    expect(el.detents).toBe('small')
    expect(el.items).toEqual(['a'])
    expect(el.open).toBe(true)
    expect(el.hasAttribute('open')).toBe(true)
    expect(contextOf(el).props.open).toBe(true)
  })

  it('win over the attributes the element was upgraded with', () => {
    const tag = uniqueTag('x-late')
    const el = create(tag, { detents: 'from-attribute', open: '', count: '4' })
    el.detents = 'from-property'
    el.open = false
    document.body.append(el)

    defineProps(tag).define()
    expect(el.detents).toBe('from-property')
    expect(el.getAttribute('detents')).toBe('from-attribute')
    expect(el.open).toBe(false)
    expect(el.hasAttribute('open')).toBe(false)
    expect(el.count).toBe(4)
    // Later attribute writes apply again.
    el.setAttribute('detents', 'later')
    expect(el.detents).toBe('later')
  })

  it('work for an element upgraded while disconnected', async () => {
    const tag = uniqueTag('x-late')
    const el = create(tag)
    el.open = true
    el.detent = 'large'
    const El = defineProps(tag)
    El.define()
    customElements.upgrade(el)
    expect(el.isConnected).toBe(false)
    expect('detents' in el).toBe(true)
    expect(el.open).toBe(true)
    expect(el.detent).toBe('large')
    // Reflection waits until the upgrade has finished.
    await Promise.resolve()
    expect(el.hasAttribute('open')).toBe(true)
    expect(el.getAttribute('detent')).toBe('large')
  })
})

describe('attribute ↔ property', () => {
  it('reflects Boolean props by default, with boolean-attribute semantics', () => {
    const El = defineProps()
    El.define()
    const el = create(El.tag)
    el.open = true
    expect(el.getAttribute('open')).toBe('')
    el.open = false
    expect(el.hasAttribute('open')).toBe(false)
    el.setAttribute('open', 'false')
    expect(el.open).toBe(true)
    el.removeAttribute('open')
    expect(el.open).toBe(false)
  })

  it('reads attr="false" for Boolean props that default to true', () => {
    const El = defineProps()
    El.define()
    const el = create(El.tag)
    expect(el.dismissible).toBe(true)
    expect(el.hasAttribute('dismissible')).toBe(false)
    el.dismissible = false
    expect(el.getAttribute('dismissible')).toBe('false')
    el.removeAttribute('dismissible')
    expect(el.dismissible).toBe(true)
    el.setAttribute('dismissible', '')
    expect(el.dismissible).toBe(true)
  })

  it('does not reflect other props unless asked', () => {
    const El = defineProps()
    El.define()
    const el = create(El.tag)
    el.detents = 'small'
    expect(el.hasAttribute('detents')).toBe(false)
    el.setAttribute('detents', 'large')
    expect(el.detents).toBe('large')
    el.removeAttribute('detents')
    expect(el.detents).toBe('medium large')

    el.matchWidth = true
    expect(el.hasAttribute('match-width')).toBe(false)
    el.setAttribute('match-width', '')
    expect(el.matchWidth).toBe(true)

    el.detent = 'large'
    expect(el.getAttribute('detent')).toBe('large')
    el.detent = null as unknown as string
    expect(el.hasAttribute('detent')).toBe(false)
    expect(el.detent).toBe('')
  })

  it('maps attribute names: kebab-case, custom names and property-only props', () => {
    const El = defineProps()
    El.define()
    expect([...El.observedAttributes].sort()).toEqual(
      ['count', 'detent', 'detents', 'dismissible', 'label-close', 'match-width', 'open', 'side'].sort(),
    )
    const el = create(El.tag, { 'label-close': 'Dismiss', secret: 'ignored' })
    expect(el.closeLabel).toBe('Dismiss')
    expect(el.secret).toBe('')
    el.secret = 'kept'
    expect(el.secret).toBe('kept')
    expect(el.getAttribute('secret')).toBe('ignored')
  })

  it('parses Number attributes and falls back to the default', () => {
    const El = defineProps()
    El.define()
    const el = create(El.tag, { count: '3' })
    expect(el.count).toBe(3)
    el.setAttribute('count', 'abc')
    expect(el.count).toBe(1)
    el.setAttribute('count', '')
    expect(el.count).toBe(1)
    el.count = '7' as unknown as number
    expect(el.count).toBe(7)
  })

  it('keeps Object and Array props property-only, with per-instance defaults', () => {
    const El = defineProps()
    El.define()
    const a = create(El.tag)
    const b = create(El.tag)
    expect(a.items).toEqual([])
    expect(a.items).not.toBe(b.items)
    expect(a.config).toBeNull()
    const config = { size: 2 }
    a.config = config
    expect(a.config).toBe(config)
    expect(a.attributes.length).toBe(0)
  })

  it('makes property and attribute writes reactive in the component', async () => {
    const El = defineProps()
    El.define()
    const el = create(El.tag)
    document.body.append(el)
    const { props } = contextOf(el)
    const seen: unknown[] = []
    const stop = watchEffect(() => seen.push([props.detents, props.items, props.open]))
    const items = ['next']
    el.items = items
    el.setAttribute('detents', 'large')
    el.open = true
    await nextTick()
    stop()
    expect(seen.at(-1)).toEqual(['large', items, true])
    expect(seen.length).toBe(2)
  })

  it('routes component writes through the accessors, so they coerce and reflect', () => {
    const El = defineProps()
    El.define()
    const el = create(El.tag)
    document.body.append(el)
    const { props } = contextOf(el)
    props.detent = 'medium'
    expect(el.getAttribute('detent')).toBe('medium')
    props.open = true
    expect(el.hasAttribute('open')).toBe(true)
    props.count = '5'
    expect(el.count).toBe(5)
    el.detents = 'small'
    expect(props.detents).toBe('small')
  })
})

describe('value props', () => {
  function defineValue() {
    const El = defineElement({
      tag: uniqueTag('x-value'),
      ...declarations,
      props: { value: { type: String, default: '' } },
      component: { setup: Probe },
    })
    El.define()
    return El
  }

  it('follow input semantics: the attribute is the default, the property the current value', () => {
    const El = defineValue()
    const el = document.createElement(El.tag) as InstanceType<typeof El>
    el.setAttribute('value', 'a')
    expect(el.value).toBe('a')
    expect(el.defaultValue).toBe('a')
    el.setAttribute('value', 'b')
    expect(el.value).toBe('b')

    el.value = 'c'
    expect(el.getAttribute('value')).toBe('b')
    el.setAttribute('value', 'd')
    expect(el.value).toBe('c')
    expect(el.defaultValue).toBe('d')

    el.defaultValue = 'e'
    expect(el.getAttribute('value')).toBe('e')
    expect(el.value).toBe('c')
  })

  it('mark the value dirty when the component writes it', () => {
    const El = defineValue()
    const el = document.createElement(El.tag) as InstanceType<typeof El>
    el.setAttribute('value', 'a')
    document.body.append(el)
    contextOf(el).props.value = 'typed'
    el.setAttribute('value', 'b')
    expect(el.value).toBe('typed')
  })
})
