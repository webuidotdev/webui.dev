import type { Component } from 'vue'
import { adopt, buildFragment, createSheet } from './dom'
import type { ActivationPolicy, ElementSchema, PropDefinition, PropTypeConstructor } from './types'

/** A prop with its attribute mapping and value conversions resolved once per definition. */
export interface PropRecord {
  readonly key: string
  readonly type: PropTypeConstructor
  /** `null` for property-only props (Object, Array, `attribute: false`). */
  readonly attribute: string | null
  readonly reflect: boolean
  initial(): unknown
  /** Attribute value → prop value. */
  fromAttribute(value: string | null): unknown
  /** Property value → attribute value (`null` removes the attribute). */
  toAttribute(value: unknown): string | null
  /** Property value → stored prop value, for props that don't reflect. */
  coerce(value: unknown): unknown
}

export const kebab = (name: string) => name.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`)

export const pascal = (tag: string) => tag.replace(/(?:^|-)([a-z\d])/g, (_, char: string) => char.toUpperCase())

const toNumber = (value: unknown, fallback: () => unknown) => {
  if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '')) return fallback()
  const number = Number(value)
  return Number.isNaN(number) ? fallback() : number
}

export function createProp(key: string, definition: PropDefinition): PropRecord {
  const type = definition.type as PropTypeConstructor
  const fallback = definition.default
  const complex = type === Object || type === Array
  const attribute = complex || definition.attribute === false ? null : (definition.attribute ?? kebab(key))
  const reflect = attribute !== null && (definition.reflect ?? type === Boolean)
  const base = { key, type, attribute, reflect }

  if (complex) {
    const initial = () => (typeof fallback === 'function' ? (fallback as () => unknown)() : (fallback ?? null))
    return {
      ...base,
      initial,
      fromAttribute: initial,
      toAttribute: () => null,
      coerce: (value) => (value === undefined ? initial() : value),
    }
  }

  if (type === Boolean) {
    // A Boolean that defaults to true reads `attr="false"` as false, like `draggable` or `spellcheck`.
    const on = fallback === true
    return {
      ...base,
      initial: () => on,
      fromAttribute: on ? (value) => value !== 'false' : (value) => value !== null,
      toAttribute: on ? (value) => (value ? null : 'false') : (value) => (value ? '' : null),
      coerce: (value) => Boolean(value),
    }
  }

  if (type === Number) {
    const initial = () => (typeof fallback === 'number' ? fallback : 0)
    return {
      ...base,
      initial,
      fromAttribute: (value) => toNumber(value, initial),
      toAttribute: (value) => {
        const number = toNumber(value, () => null)
        return number === null ? null : String(number)
      },
      coerce: (value) => toNumber(value, initial),
    }
  }

  const initial = () => (fallback === undefined || fallback === null ? '' : String(fallback))
  return {
    ...base,
    initial,
    fromAttribute: (value) => value ?? initial(),
    toAttribute: (value) => (value === null || value === undefined ? null : String(value)),
    coerce: (value) => (value === null || value === undefined ? initial() : String(value)),
  }
}

/** A Vue component that renders nothing, used when a renderless SFC ships without a render function. */
const renderNothing = () => null

// Vue's `app.mount()` would otherwise copy the container's innerHTML into `component.template`.
function renderable(component: Component): Component {
  if (typeof component === 'function' || component.render || component.template) return component
  return { ...component, render: renderNothing }
}

/** Everything derived from a schema once, shared by all instances of the definition. */
export class Definition {
  readonly props: readonly PropRecord[]
  readonly byKey = new Map<string, PropRecord>()
  readonly byAttribute = new Map<string, PropRecord>()
  readonly observedAttributes: readonly string[]
  /** The `value` prop follows input semantics: the attribute is the default, the property the current value. */
  readonly valueProp: PropRecord | undefined
  readonly policy: ActivationPolicy
  /** Accessor names whose pre-upgrade own properties are captured and replayed. */
  readonly captureKeys: readonly string[]
  /** Dev-only: names already warned about. */
  readonly warned = new Set<string>()

  #fragment: DocumentFragment | undefined
  #sheet: CSSStyleSheet | null | undefined
  #documentSheet: CSSStyleSheet | null | undefined
  readonly #documentRoots = new WeakSet<Node>()
  #component: Component | undefined
  #loading: Promise<Component> | undefined

  constructor(readonly schema: ElementSchema) {
    this.props = Object.entries(schema.props ?? {}).map(([key, definition]) => createProp(key, definition))
    for (const prop of this.props) {
      this.byKey.set(prop.key, prop)
      if (prop.attribute) this.byAttribute.set(prop.attribute, prop)
    }
    this.observedAttributes = [...this.byAttribute.keys()]
    const value = this.byKey.get('value')
    this.valueProp = value?.attribute && !value.reflect ? value : undefined
    this.policy = schema.activate ?? 'connect'
    const keys = this.props.map((prop) => prop.key)
    if (this.valueProp && !this.byKey.has('defaultValue')) keys.push('defaultValue')
    if (schema.formAssociated && !this.byKey.has('name')) keys.push('name')
    this.captureKeys = keys
  }

  /** Fresh prop values for a new instance. */
  values() {
    const values: Record<string, unknown> = {}
    for (const prop of this.props) values[prop.key] = prop.initial()
    return values
  }

  /** A clone of the static shadow template, built once per definition. */
  template() {
    this.#fragment ??= buildFragment(this.schema.template)
    return this.#fragment.cloneNode(true)
  }

  /** The shared mechanics sheet, or `null` when the schema has no mechanics CSS. */
  sheet() {
    if (this.#sheet === undefined) this.#sheet = this.schema.mechanics?.trim() ? createSheet(this.schema.mechanics) : null
    return this.#sheet
  }

  /** Adopts `documentMechanics` once per document or shadow root, inside `@layer ui.mechanics`. */
  adoptDocumentMechanics(root: Node) {
    if (this.#documentSheet === undefined) {
      const css = this.schema.documentMechanics?.trim()
      this.#documentSheet = css ? createSheet(`@layer ui.mechanics {\n${css}\n}`) : null
    }
    if (!this.#documentSheet || this.#documentRoots.has(root)) return
    if (root instanceof Document || root instanceof ShadowRoot) {
      this.#documentRoots.add(root)
      adopt(root, this.#documentSheet)
    }
  }

  #preloading: Promise<void> | undefined

  /**
   * Loads a lazy component without mounting anything (the element class's `preload()`). Once it has
   * loaded, `component()` returns it synchronously, so an activation mounts in its own task.
   * `idle` defers the import to an idle moment; either way the load starts once per definition.
   */
  preload(options: { idle?: boolean } = {}): Promise<void> {
    if (this.#component || typeof this.schema.component !== 'function') return Promise.resolve()
    if (this.#preloading) return this.#preloading
    const load = () =>
      Promise.resolve(this.component()).then(
        () => undefined,
        (error: unknown) => {
          this.#preloading = undefined
          throw error
        },
      )
    if (!options.idle || this.#loading) return (this.#preloading = load())
    this.#preloading = new Promise<void>((resolve, reject) => {
      const run = () => void load().then(resolve, reject)
      if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 2000 })
      else setTimeout(run, 200)
    })
    return this.#preloading
  }

  /** The component, or a promise while a lazy import is loading. `undefined` without a component. */
  component(): Component | Promise<Component> | undefined {
    if (this.#component) return this.#component
    const source = this.schema.component
    if (!source) return undefined
    if (typeof source !== 'function') return (this.#component = renderable(source))
    this.#loading ??= Promise.resolve((source as () => unknown)()).then(
      (loaded) => {
        const component = (
          loaded !== null && typeof loaded === 'object' && 'default' in loaded ? loaded.default : loaded
        ) as Component
        return (this.#component = renderable(component))
      },
      (error: unknown) => {
        this.#loading = undefined
        throw error
      },
    )
    return this.#loading
  }
}
