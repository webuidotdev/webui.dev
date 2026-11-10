import type { Ref } from './reactivity'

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

/**
 * DOM helpers passed to `schema.template`. They use DOM APIs only, never `innerHTML`.
 *
 * `el()` returns a plain `HTMLElement`: typing it through `HTMLElementTagNameMap` made the template's
 * return type depend on the element classes each `index.ts` adds to that map, so a schema could
 * reference itself (TS7022/TS7023). Templates only build nodes, so nothing needs the narrower type.
 */
export interface TemplateHelpers {
  el(tag: string, attributes?: TemplateAttributes | null, ...children: TemplateChild[]): HTMLElement
  /** `slot()` is the default slot, `slot('name')` a named one. */
  slot(name?: string, attributes?: TemplateAttributes | null): HTMLSlotElement
}

/** When the behavior mounts. */
export type ActivationPolicy = 'connect' | 'idle' | 'visible' | 'interest' | 'open'

/** A behavior's setup: runs once per mount, with the element context current (`useElement()`). */
export type Setup = () => void

/** A behavior given directly, so it mounts in the same task as its activation. */
export interface Behavior {
  readonly setup: Setup
}

/** What a behavior module may export: the setup itself (`export default function behavior()`) or a `{ setup }`. */
export type BehaviorModule = Setup | Behavior | { readonly default: Setup | Behavior }

/** A lazy import (`() => import('./behavior')`): any function is treated as a loader. */
export type ComponentLoader = () => Promise<BehaviorModule>
export type ComponentSource = Behavior | ComponentLoader

/**
 * Names for `commands`, `states` and `timelines`: plain names, or `{ name: description }` records so
 * the manifest and the docs API tables can describe each one. Both forms work everywhere.
 */
export type NamedList<N extends string = string> = readonly N[] | Readonly<Record<N, string>>

/** Attributes the runtime fills in on invokers at connect, keyed by command (`--toggle`, `toggle-popover`). */
export type InvokerDefaults = Readonly<Record<string, Readonly<Record<string, string>>>>

export interface ElementSchema {
  readonly tag: `${string}-${string}`
  readonly description?: string
  readonly status?: 'experimental' | 'stable'
  readonly props?: PropsDefinition
  readonly events?: Readonly<Record<string, EventDefinition>>
  /** Methods generated on the prototype; the component implements them with `expose()`. */
  readonly methods?: Readonly<Record<string, MethodDefinition>>
  /** Custom commands (`--name`) the element handles: names, or `{ name: description }`. */
  readonly commands?: NamedList
  /** Host `:state()` names, or `{ name: description }`. A trailing `*` declares a family, e.g. `side-*`. */
  readonly states?: NamedList
  readonly parts?: readonly string[]
  /** Named slots in the shadow template, besides the default slot. */
  readonly slots?: readonly string[]
  /** Named timelines, or `{ name: description }`. */
  readonly timelines?: NamedList<`--${string}`>
  readonly cssVars?: readonly `--${string}`[]
  /** Shadow-root mechanics CSS: one constructable stylesheet per definition. */
  readonly mechanics?: string
  /** CSS adopted once per document (or shadow root) inside `@layer ui.mechanics`. */
  readonly documentMechanics?: string
  /** The static shadow template. Defaults to `[slot()]`. */
  readonly template?: (helpers: TemplateHelpers) => Node | readonly Node[]
  /** Default ARIA role, set through ElementInternals. */
  readonly role?: string
  /**
   * Also write `role` as a host attribute at connect when the author set none, for tools that read
   * only attributes (axe-core reports `aria-required-parent` on menu items and options otherwise).
   * The attribute is taken back on disconnect if it still holds the default.
   */
  readonly roleAttribute?: boolean
  /**
   * Pattern C (an element that enhances its parent container, such as a `<dialog>`): record the
   * container's `beforetoggle` and `toggle` events from connect until mount, for
   * `useElement().activation.containerEvents`.
   */
  readonly container?: boolean
  /**
   * ARIA defaults written at connect on invokers that target the host and lack them, before a lazy
   * component mounts: `{ '--toggle': { 'aria-pressed': 'false' } }`. Keys are commands
   * (`popovertarget` counts as `toggle-popover`); `*` applies to every invoker.
   */
  readonly invokerDefaults?: InvokerDefaults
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

/** How the host came back while the component stayed mounted. */
export type ReconnectKind = 'insert' | 'move'

/** When and how the element activated (docs/contracts/element-api.md §3.2). */
export interface ActivationInfo {
  /** `performance.now()` when activation was requested: the connect, the wake, the first event or call. */
  readonly requested: number
  /** `performance.now()` when the component mounted. */
  readonly mounted: number
  /** With `schema.container`: the container's `beforetoggle` and `toggle` events before mount, in order. */
  readonly containerEvents: readonly Event[]
}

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
  /**
   * Form-associated elements: called when the host's disabled state changes, from its own `disabled`
   * attribute or a disabled `<fieldset>` around it (`formDisabledCallback`). Read the state at
   * setup with `host.matches(':disabled')`.
   */
  onFormDisabled(fn: (disabled: boolean) => void): () => void
  /**
   * Called when the host is removed and inserted again in the same task (`insert`), or moved with
   * `moveBefore()` (`move`), while the component stays mounted. An open popover host is hidden by
   * such a removal without `toggle` events: re-read what the platform may have changed.
   */
  onReconnect(fn: (kind: ReconnectKind) => void): () => void
  /**
   * Writes the `value` prop. `dirty: false` keeps input semantics intact for normalizing or an
   * initial selection: a later `value` attribute change still applies. Default `dirty: true`, as a
   * write through `props.value` does.
   */
  setValue(value: unknown, options?: { dirty?: boolean }): void
  /** When and how the element activated, and a Pattern C container's events before mount. */
  readonly activation: ActivationInfo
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
  /**
   * Loads a lazy component without mounting anything, so the next activation mounts in the same
   * task as its trigger. `{ idle: true }` waits for an idle moment (once per definition). Resolves
   * when the component is loaded; rejects if the import fails (a later activation retries).
   */
  preload(options?: { idle?: boolean }): Promise<void>
}

/** Props of an element class (`PropsOf<typeof SheetView>`) or of a schema. */
export type PropsOf<T> = T extends { readonly schema: infer S } ? SchemaProps<S> : SchemaProps<T>

declare global {
  interface HTMLElementEventMap {
    command: CommandEvent
  }
}
