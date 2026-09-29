import type { Component, Ref } from 'vue'

/* ------------------------------------------------------------------ props */

/** Constructors accepted as a prop `type`. Object and Array props are property-only. */
export type PropTypeConstructor =
  | StringConstructor
  | NumberConstructor
  | BooleanConstructor
  | ObjectConstructor
  | ArrayConstructor

/**
 * Narrows a prop's value type, the same way Vue does:
 * `side: { type: String as PropType<'top' | 'bottom'>, default: 'bottom' }`.
 */
// explicit: `any` mirrors Vue's PropType so `String as PropType<'a' | 'b'>` stays a valid cast
export type PropType<T> = (new (...args: any[]) => T & object) | (() => T)

export interface PropDefinition {
  /** `String | Number | Boolean | Object | Array`, optionally narrowed with `PropType<T>`. */
  readonly type: PropTypeConstructor | PropType<unknown>
  /** The value when the attribute is absent. Object and Array props take a factory: `() => []`. */
  readonly default?: unknown
  /** The attribute name. Defaults to the kebab-case prop name; `false` makes the prop property-only. */
  readonly attribute?: string | false
  /** Mirror property writes to the attribute. Defaults to `true` for Boolean props, `false` otherwise. */
  readonly reflect?: boolean
  readonly description?: string
}

export type PropsDefinition = Readonly<Record<string, PropDefinition>>

type InferType<T> = T extends StringConstructor
  ? string
  : T extends NumberConstructor
    ? number
    : T extends BooleanConstructor
      ? boolean
      : T extends ArrayConstructor
        ? unknown[]
        : T extends ObjectConstructor
          ? Record<string, unknown>
          : T extends PropType<infer V>
            ? V
            : unknown

/** The value type of one prop definition. Object and Array props without a default may be `null`. */
export type InferProp<D> = D extends { readonly type: infer T }
  ? D extends { readonly default: unknown }
    ? InferType<T>
    : InferType<T> extends string | number | boolean
      ? InferType<T>
      : InferType<T> | null
  : unknown

/** The props store type of a `props` definition. */
export type InferProps<P> = { -readonly [K in keyof P]: InferProp<P[K]> }

/* ----------------------------------------------------------------- schema */

export interface EventDefinition {
  /** The `detail` type as TypeScript source text, for the manifest and docs. */
  readonly detail?: string
  readonly cancelable?: boolean
  /** Custom events bubble unless this is `false`. */
  readonly bubbles?: boolean
  readonly description?: string
}

export interface MethodDefinition {
  readonly description?: string
  /** Parameters as TypeScript source text, for the manifest and docs. */
  readonly params?: string
  /** Return type as TypeScript source text. */
  readonly returns?: string
}

export interface AnatomyPart {
  /** A readable part name used in dev warnings and docs. */
  readonly part: string
  /** Selector evaluated against the host (`:scope` is the host). */
  readonly selector: string
  readonly required?: boolean
  /** `false` warns when more than one node matches. */
  readonly multiple?: boolean
  readonly description?: string
}

export type TemplateAttributes = Readonly<Record<string, string | number | boolean | null | undefined>>
export type TemplateChild = Node | string | readonly (Node | string)[]

/** DOM helpers passed to `schema.template`. They use DOM APIs only, never `innerHTML`. */
export interface TemplateHelpers {
  el<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    attributes?: TemplateAttributes | null,
    ...children: TemplateChild[]
  ): HTMLElementTagNameMap[K]
  el(tag: string, attributes?: TemplateAttributes | null, ...children: TemplateChild[]): HTMLElement
  /** `slot()` is the default slot, `slot('name')` a named one. */
  slot(name?: string, attributes?: TemplateAttributes | null): HTMLSlotElement
}

/** When the Vue component mounts. */
export type ActivationPolicy = 'connect' | 'idle' | 'visible' | 'interest' | 'open'

/** A lazy import (`() => import('./Name.ce.vue')`) or a component loaded eagerly. */
export type ComponentLoader = () => Promise<Component | { default: Component }>
export type ComponentSource = Component | ComponentLoader

export interface ElementSchema {
  readonly tag: `${string}-${string}`
  readonly description?: string
  readonly status?: 'experimental' | 'stable'
  readonly props?: PropsDefinition
  readonly events?: Readonly<Record<string, EventDefinition>>
  /** Methods generated on the prototype; the component implements them with `expose()`. */
  readonly methods?: Readonly<Record<string, MethodDefinition>>
  readonly commands?: readonly string[]
  /** Host `:state()` names. A trailing `*` declares a family, e.g. `side-*`. */
  readonly states?: readonly string[]
  readonly parts?: readonly string[]
  /** Named slots in the shadow template, besides the default slot. */
  readonly slots?: readonly string[]
  readonly timelines?: readonly `--${string}`[]
  readonly cssVars?: readonly `--${string}`[]
  /** Shadow-root mechanics CSS: one constructable stylesheet per definition. */
  readonly mechanics?: string
  /** CSS adopted once per document (or shadow root) inside `@layer ui.mechanics`. */
  readonly documentMechanics?: string
  /** The static shadow template. Defaults to `[slot()]`. */
  readonly template?: (helpers: TemplateHelpers) => Node | readonly Node[]
  /** Default ARIA role, set through ElementInternals. */
  readonly role?: string
  readonly formAssociated?: boolean
  readonly activate?: ActivationPolicy
  readonly component?: ComponentSource
  /** web-features ids, for the docs tier badges. */
  readonly platform?: readonly string[]
  readonly anatomy?: readonly AnatomyPart[]
}

/* ---------------------------------------------------------------- context */

export interface DispatchInit<T = unknown> {
  detail?: T
  cancelable?: boolean
  bubbles?: boolean
  composed?: boolean
  /** Required for native names (`toggle`, `beforetoggle`, `input`, `change`, `cancel`, `close`, …). */
  event?: Event
}

export type FormStateRestoreMode = 'restore' | 'autocomplete'

export interface ElementContext<P extends object = Record<string, unknown>> {
  /** The custom element. */
  readonly host: HTMLElement
  readonly root: ShadowRoot
  readonly internals: ElementInternals
  /** Props store (read + write). Writes go through the element's accessors, so they coerce and reflect. */
  readonly props: P
  /** A shadow mechanics node by `part` name. Throws when the template has no such part. */
  part(name: string): HTMLElement
  /** Assigned elements of a slot (the default slot without a name), updated on `slotchange`. */
  slotted(name?: string): Ref<Element[]>
  /** Queries the host `:state(name)`, or sets it when `on` is given. */
  state(name: string, on?: boolean): boolean
  /** Writes a custom property into the per-instance `:host` rule (never the style attribute). */
  setVar(name: `--${string}`, value: string | null): void
  /** Writes any property into the per-instance `:host` rule (anchoring uses it). */
  hostStyle(property: string, value: string | null): void
  /**
   * Dispatches on the host. Custom names become bubbling, composed `CustomEvent`s.
   * Native names require the native event: `dispatch('toggle', { event: new ToggleEvent('toggle', …) })`.
   */
  dispatch<T = unknown>(type: string, init?: DispatchInit<T>): boolean
  /**
   * Listens on the host until unmount. `command`, `beforetoggle`, `toggle`, `interest` and `loseinterest`
   * listeners also receive the events queued before activation.
   */
  on<K extends keyof HTMLElementEventMap>(type: K, handler: (event: HTMLElementEventMap[K]) => void): () => void
  on(type: string, handler: (event: Event) => void): () => void
  /** Handles one command (`--name` or a popover command). Receives queued commands after a lazy mount. */
  onCommand(command: string, handler: (event: CommandEvent) => void): () => void
  onFormReset(fn: () => void): () => void
  onFormStateRestore(fn: (state: unknown, mode: FormStateRestoreMode) => void): () => void
  setFormValue(value: FormData | string | File | null, state?: unknown): void
  setValidity(flags: ValidityStateFlags, message?: string, anchor?: HTMLElement): void
  /** Implements the methods declared in `schema.methods` while mounted. */
  // explicit: exposed methods take arbitrary arguments; the schema only documents them
  expose(methods: Readonly<Record<string, (...args: any[]) => unknown>>): void
  /** Dev-only console warning prefixed with the tag. */
  warn(message: string): void
}

/* ---------------------------------------------------------------- classes */

type SchemaProps<S> = S extends { readonly props: infer P extends PropsDefinition } ? InferProps<P> : {}

type ValueDefault<S> = S extends { readonly props: { readonly value: infer D } } ? { defaultValue: InferProp<D> } : {}

type SchemaMethods<S> = S extends { readonly methods: infer M }
  ? // explicit: method signatures are not expressible from schema metadata; subclass to type them
    { [K in keyof M]: (...args: any[]) => any }
  : {}

export interface FormAssociatedMembers {
  readonly form: HTMLFormElement | null
  readonly labels: NodeList
  readonly validity: ValidityState
  readonly validationMessage: string
  readonly willValidate: boolean
  readonly type: string
  name: string
  checkValidity(): boolean
  reportValidity(): boolean
}

type FormMembers<S> = S extends { readonly formAssociated: true } ? FormAssociatedMembers : {}

/** The instance type of an element class created by `defineElement(schema)`. */
export type ElementInstance<S extends ElementSchema = ElementSchema> = HTMLElement &
  SchemaProps<S> &
  ValueDefault<S> &
  SchemaMethods<S> &
  FormMembers<S>

export interface ElementConstructor<S extends ElementSchema = ElementSchema> {
  new (): ElementInstance<S>
  readonly prototype: ElementInstance<S>
  readonly tag: S['tag']
  readonly schema: S
  readonly observedAttributes: readonly string[]
  readonly formAssociated: boolean
  /** Defines the element once: `define(tag = schema.tag, registry = customElements)`. */
  define(tag?: string, registry?: CustomElementRegistry): void
}

/** Props of an element class (`PropsOf<typeof SheetView>`) or of a schema. */
export type PropsOf<T> = T extends { readonly schema: infer S } ? SchemaProps<S> : SchemaProps<T>

declare global {
  interface HTMLElementEventMap {
    command: CommandEvent
  }
}
