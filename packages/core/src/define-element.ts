import type { Component } from 'vue'
import {
  cancelIdle,
  cancelInterest,
  cancelVisible,
  wakes,
  whenIdle,
  whenInterested,
  whenVisible,
  type Wake,
} from './activation'
import { runSetup, Session, type ElementRuntime } from './context'
import { checkAnatomy, checkSchema, devWarn } from './dev'
import { Controllers, type ReactiveController, type ReactiveControllerHost } from './controllers/host'
import { ROUTED_EVENTS } from './events'
import { adopt } from './dom'
import { applyInvokerDefaults } from './invoker-defaults'
import { decodeState, FORM_MEMBERS } from './forms'
import { Definition, pascal, type PropRecord } from './schema'
import { effectScope, shallowReactive, type EffectScope } from './reactivity'
import type { ElementConstructor, ElementSchema, FormStateRestoreMode } from './types'

const DEFINITION = Symbol('definition')

/** Every element's ElementInternals, for `internalsOf()`. */
const internalsByElement = new WeakMap<Element, ElementInternals>()

/**
 * The ElementInternals of an element created by `defineElement()`, available from its constructor
 * on, before the component mounts: an element class (or code it owns, such as triggers that run
 * before the behavior loads) can set `states` early. `undefined` for any other element.
 */
export function internalsOf(element: Element): ElementInternals | undefined {
  return internalsByElement.get(element)
}

/** Container events recorded per element until mount (`schema.container`). */
const CONTAINER_EVENTS = ['beforetoggle', 'toggle'] as const
const now = () => (typeof performance === 'undefined' ? Date.now() : performance.now())

/** Work received before the component mounted, replayed right after mount. */
type Pending =
  | { readonly kind: 'event'; readonly event: Event }
  | { readonly kind: 'reset' }
  | { readonly kind: 'restore'; readonly state: unknown; readonly mode: FormStateRestoreMode }
  | {
      readonly kind: 'call'
      readonly name: string
      readonly args: unknown[]
      resolve(value: unknown): void
      reject(error: unknown): void
    }

const MAX_PENDING = 64

// Element modules may be imported by SSR or tooling: without a DOM the class extends a stub.
const Base = (globalThis.HTMLElement ?? class {}) as typeof HTMLElement

const instanceCounters = new Map<string, number>()
function nextInstanceId(tag: string) {
  const id = (instanceCounters.get(tag) ?? 0) + 1
  instanceCounters.set(tag, id)
  return id
}

/**
 * The setup of a behavior: a `behavior.ts` default export (a function), or the `setup()` of a
 * renderless Vue SFC (`<script setup>` compiles to one), called without a component instance.
 */
function setupOf(component: Component): () => void {
  if (typeof component === 'function') return component as () => void
  const setup = (component as { setup?: (props: object, context: object) => unknown }).setup
  const context = { attrs: {}, slots: {}, emit() {}, expose() {} }
  return () => void setup?.({}, context)
}

type FormMember = (typeof FORM_MEMBERS)[number]

// Functions with access to private members. They are assigned in the class static block.
let propAccessor: (prop: PropRecord) => PropertyDescriptor
let defaultValueAccessor: (prop: PropRecord) => PropertyDescriptor
let methodStub: (name: string) => PropertyDescriptor
let formMember: (name: FormMember) => PropertyDescriptor
let formCallbacks: PropertyDescriptorMap
let routeEvent: EventListener

class UIElement extends Base implements ReactiveControllerHost {
  static define(tag?: string, registry: CustomElementRegistry = customElements) {
    const self = this as unknown as CustomElementConstructor & { readonly tag: string }
    const name = tag ?? self.tag
    if (registry.get(name)) return
    // A constructor can be registered once per registry, so a renamed definition gets a subclass.
    registry.define(name, registry.getName(self) ? class extends self {} : self)
  }

  readonly #definition: Definition
  readonly #root: ShadowRoot
  readonly #internals: ElementInternals
  readonly #store: Record<string, unknown>
  #props: Record<string, unknown> | undefined
  #phase: 'dormant' | 'loading' | 'mounted' = 'dormant'
  #built = false
  #scope: EffectScope | undefined
  readonly #controllers = new Controllers()
  #session: Session | undefined
  #pending: Pending[] | undefined
  /** Upgrade-time attribute callbacks to skip, because a captured property wins over the attribute. */
  #skip: Set<string> | undefined
  /** Captured properties whose replay writes attributes, deferred until the upgrade has finished. */
  #replay: Map<string, unknown> | undefined
  /** Input semantics: once the value is set by property or interaction, the attribute is only the default. */
  #dirty = false
  /** Per-instance sheet with one `:host` rule: CSS variables and anchoring styles. */
  #hostSheet: CSSStyleSheet | undefined
  #hostDeclarations: CSSStyleDeclaration | undefined
  #wake: Wake | undefined
  #instanceId: number | undefined
  #runtime: Omit<ElementRuntime, 'activation'> | undefined
  /** Removed from the document since the last connect; a connect while mounted is a reinsertion. */
  #detached = false
  /** Whether the host `role` attribute was written by `roleAttribute`. */
  #roleWritten = false
  /** When activation was requested, for `activation.requested`. */
  #requested = 0
  /** A Pattern C container's toggle events until mount (`schema.container`). */
  #containerEvents: Event[] = []
  #containerListeners: AbortController | undefined

  constructor() {
    super()
    const definition = (new.target as unknown as Record<symbol, Definition | undefined>)[DEFINITION]
    if (!definition) throw new TypeError('Element classes are created with defineElement()')
    this.#definition = definition
    this.#root = this.attachShadow({ mode: 'open' })
    this.#internals = this.attachInternals()
    internalsByElement.set(this, this.#internals)
    if (definition.schema.role) this.#internals.role = definition.schema.role
    this.#store = shallowReactive(definition.values())
    this.#capture()
  }

  /* ----------------------------------------------------------- controllers */

  // Lit's ReactiveControllerHost protocol, so the same controllers run in these elements, in
  // authors' own elements (`ControllerHost`) and in Lit elements (controllers/host.ts).
  addController(controller: ReactiveController) {
    this.#controllers.add(controller)
  }

  removeController(controller: ReactiveController) {
    this.#controllers.remove(controller)
  }

  requestUpdate() {
    this.#controllers.request()
  }

  get updateComplete() {
    return this.#controllers.complete
  }

  /* ------------------------------------------------------------ lifecycle */

  connectedCallback() {
    this.#flushReplay()
    const definition = this.#definition
    const schema = definition.schema
    if (!this.#built) {
      this.#built = true
      this.#root.append(definition.template())
      const sheet = definition.sheet()
      if (sheet) adopt(this.#root, sheet)
      for (const type of ROUTED_EVENTS) this.addEventListener(type, routeEvent)
    }
    definition.adoptDocumentMechanics(this.getRootNode())
    if (schema.roleAttribute && schema.role && !this.hasAttribute('role')) {
      this.setAttribute('role', schema.role)
      this.#roleWritten = true
    }
    if (schema.invokerDefaults) applyInvokerDefaults(this, schema.invokerDefaults)
    const reinserted = this.#detached
    this.#detached = false
    this.#controllers.connected()
    if (this.#phase === 'mounted') {
      // Removed and inserted again in the same task: the app survived, the platform may not have
      // kept everything (an open popover host was hidden without toggle events).
      if (reinserted) this.#session?.reconnect('insert')
      return
    }
    if (schema.container && this.#phase === 'dormant') this.#watchContainer()
    if (this.#phase === 'dormant') this.#schedule()
  }

  disconnectedCallback() {
    this.#unschedule()
    this.#detached = true
    this.#controllers.disconnected()
    // Moves (remove + insert in the same task) reconnect before this runs, so the app survives them.
    queueMicrotask(() => {
      if (this.isConnected) return
      this.#unwatchContainer()
      if (this.#roleWritten) {
        this.#roleWritten = false
        if (this.getAttribute('role') === this.#definition.schema.role) this.removeAttribute('role')
      }
      this.#deactivate()
    })
  }

  /** `moveBefore()` keeps the element and its app as they are. */
  connectedMoveCallback() {
    this.#definition.adoptDocumentMechanics(this.getRootNode())
    if (this.#phase === 'mounted') this.#session?.reconnect('move')
  }

  attributeChangedCallback(name: string, previous: string | null, value: string | null) {
    if (previous === null && this.#skip?.delete(name)) return
    const prop = this.#definition.byAttribute.get(name)
    if (!prop || (prop === this.#definition.valueProp && this.#dirty)) return
    this.#write(prop, prop.fromAttribute(value))
  }

  /* ---------------------------------------------------------------- props */

  /**
   * Captures properties set on the element before it was upgraded (frameworks set properties, not
   * attributes), deletes them so the prototype accessors apply, and replays them.
   */
  #capture() {
    const definition = this.#definition
    const own = this as unknown as Record<string, unknown>
    let captured: [string, unknown][] | undefined
    for (const key of definition.captureKeys) {
      if (!Object.hasOwn(this, key)) continue
      ;(captured ??= []).push([key, own[key]])
      delete own[key]
    }
    if (!captured) return
    const replay = new Map<string, unknown>()
    for (const [key, value] of captured) {
      const prop = definition.byKey.get(key)
      if (!prop) {
        replay.set(key, value) // attribute-only accessors: `defaultValue`, `name`
        continue
      }
      // The captured property wins over the attribute the element was upgraded with.
      if (prop.attribute && this.hasAttribute(prop.attribute)) (this.#skip ??= new Set()).add(prop.attribute)
      if (prop === definition.valueProp) this.#dirty = true
      this.#write(prop, prop.reflect ? prop.fromAttribute(prop.toAttribute(value)) : prop.coerce(value))
      if (prop.reflect) replay.set(key, undefined)
    }
    // Attribute writes wait until the upgrade has finished: the next connect or microtask.
    if (replay.size) this.#replay = replay
    if (this.#replay || this.#skip) queueMicrotask(() => this.#flushReplay())
  }

  #flushReplay() {
    // By now the upgrade's own attribute callbacks have run, so nothing is left to skip.
    this.#skip = undefined
    const replay = this.#replay
    if (!replay) return
    this.#replay = undefined
    for (const [key, value] of replay) {
      const prop = this.#definition.byKey.get(key)
      if (prop) this.#reflect(prop, this.#store[key])
      else (this as unknown as Record<string, unknown>)[key] = value
    }
  }

  #write(prop: PropRecord, value: unknown) {
    this.#store[prop.key] = value
    if (prop.key === 'open' && value === true && this.#definition.policy === 'open') this.#activate()
  }

  #reflect(prop: PropRecord, value: unknown) {
    const attribute = prop.toAttribute(value)
    if (attribute === null) this.removeAttribute(prop.attribute!)
    else this.setAttribute(prop.attribute!, attribute)
    return attribute
  }

  #set(prop: PropRecord, value: unknown) {
    this.#replay?.delete(prop.key)
    if (prop === this.#definition.valueProp) this.#dirty = true
    if (prop.reflect) this.#write(prop, prop.fromAttribute(this.#reflect(prop, value)))
    else this.#write(prop, prop.coerce(value))
  }

  /** The props store handed to the component: reads are reactive, writes go through the accessors. */
  #componentProps() {
    return (this.#props ??= new Proxy(this.#store, {
      set: (target, key, value) => {
        const prop = typeof key === 'string' ? this.#definition.byKey.get(key) : undefined
        if (!prop) return Reflect.set(target, key, value)
        this.#set(prop, value)
        return true
      },
    }))
  }

  /* ----------------------------------------------------------- activation */

  #schedule() {
    switch (this.#definition.policy) {
      case 'connect':
        this.#activate()
        break
      case 'idle':
        whenIdle(this.#waker())
        break
      case 'visible':
        whenVisible(this, this.#waker())
        break
      case 'interest':
        whenInterested(this, this.#waker())
        break
      case 'open':
        if (this.#store.open === true) this.#activate()
        break
    }
  }

  #unschedule() {
    switch (this.#definition.policy) {
      case 'idle':
        if (this.#wake) cancelIdle(this.#wake)
        break
      case 'visible':
        cancelVisible(this)
        break
      case 'interest':
        cancelInterest(this)
        break
    }
  }

  #waker() {
    return (this.#wake ??= () => this.#activate())
  }

  #activate() {
    if (this.#phase !== 'dormant' || !this.#built || !this.isConnected) return
    this.#requested = now()
    this.#unschedule()
    const component = this.#definition.component()
    if (!(component instanceof Promise)) {
      this.#mount(component)
      return
    }
    this.#phase = 'loading'
    component.then(
      (loaded) => {
        if (this.#phase === 'loading' && this.isConnected) this.#mount(loaded)
      },
      (error: unknown) => {
        if (this.#phase !== 'loading') return
        console.error(`[${this.localName}] failed to load the component`, error)
        this.#drop(error)
        this.#phase = 'dormant'
      },
    )
  }

  #mount(component: Component | undefined) {
    const tag = this.localName
    this.#phase = 'mounted'
    const containerEvents = this.#containerEvents
    this.#containerEvents = []
    this.#unwatchContainer()
    if (component) {
      const session = new Session({
        ...this.#runtimeOf(),
        activation: { requested: this.#requested, mounted: now(), containerEvents },
      })
      const prefix = `${tag}-${(this.#instanceId ??= nextInstanceId(tag))}`
      let ids = 0
      const scope = effectScope(true)
      this.#session = session
      this.#scope = scope
      // The behavior is renderless: its setup runs in an effect scope the element owns, with the
      // element context current. No renderer, no app (docs/decisions/engine.md).
      scope.run(() =>
        runSetup({ context: session.context, nextId: () => `${prefix}-${ids++}` }, () => {
          try {
            setupOf(component)()
          } catch (error) {
            console.error(`[${tag}] setup function`, error)
          }
        }),
      )
    }
    if (import.meta.env.DEV) checkAnatomy(this, tag, this.#definition.schema)
    const pending = this.#pending
    this.#pending = undefined
    if (pending) for (const item of pending) this.#run(item)
  }

  #deactivate() {
    const phase = this.#phase
    if (phase === 'dormant') return
    this.#phase = 'dormant'
    this.#drop(new DOMException(`<${this.localName}> was disconnected`, 'AbortError'))
    if (phase !== 'mounted') return
    this.#scope?.stop()
    this.#session?.dispose()
    this.#scope = undefined
    this.#session = undefined
    // The component re-derives states and variables when it mounts again.
    this.#internals.states.clear()
    this.#clearHostStyle()
  }

  #runtimeOf(): Omit<ElementRuntime, 'activation'> {
    return (this.#runtime ??= {
      host: this,
      root: this.#root,
      internals: this.#internals,
      props: this.#componentProps(),
      definition: this.#definition,
      style: (property, value) => this.#style(property, value),
      setValue: (value, dirty) => {
        const prop = this.#definition.valueProp
        if (!prop) return
        if (dirty) this.#set(prop, value)
        else {
          this.#replay?.delete(prop.key)
          this.#write(prop, prop.coerce(value))
        }
      },
    })
  }

  /* ------------------------------------------------------------ container */

  /** Pattern C: records the parent container's toggle events until the component mounts. */
  #watchContainer() {
    this.#unwatchContainer()
    const container = this.parentElement
    if (!container) return
    const listeners = (this.#containerListeners = new AbortController())
    const record = (event: Event) => {
      if (event.target !== container) return
      if (this.#containerEvents.length < MAX_PENDING) this.#containerEvents.push(event)
    }
    for (const type of CONTAINER_EVENTS) container.addEventListener(type, record, { signal: listeners.signal })
  }

  #unwatchContainer() {
    this.#containerListeners?.abort()
    this.#containerListeners = undefined
  }

  /* -------------------------------------------------------------- pending */

  #queue(item: Pending) {
    const pending = (this.#pending ??= [])
    if (pending.length < MAX_PENDING) pending.push(item)
    else if (item.kind === 'call') item.reject(new DOMException('Too many pending calls', 'QuotaExceededError'))
  }

  #drop(reason: unknown) {
    const pending = this.#pending
    this.#pending = undefined
    if (pending) for (const item of pending) if (item.kind === 'call') item.reject(reason)
  }

  #run(item: Pending) {
    switch (item.kind) {
      case 'event':
        this.#session?.deliver(item.event)
        break
      case 'reset':
        this.#session?.reset()
        break
      case 'restore':
        this.#session?.restore(item.state, item.mode)
        break
      case 'call':
        try {
          item.resolve(this.#call(item.name, item.args))
        } catch (error) {
          item.reject(error)
        }
        break
    }
  }

  #onEvent(event: Event) {
    if (this.#phase === 'mounted') {
      this.#session?.deliver(event)
      return
    }
    if (!this.#built || !this.isConnected) return
    this.#queue({ kind: 'event', event })
    if (wakes(this.#definition.policy, event.type)) this.#activate()
  }

  #call(name: string, args: unknown[]): unknown {
    const tag = this.localName
    if (this.#phase === 'dormant') this.#activate()
    if (this.#phase === 'mounted') {
      if (!this.#session) throw new TypeError(`[${tag}] ${name}() needs a component`)
      return this.#session.call(tag, name, args)
    }
    if (this.#phase === 'loading') {
      return new Promise((resolve, reject) => this.#queue({ kind: 'call', name, args, resolve, reject }))
    }
    throw new DOMException(`<${tag}>.${name}() needs a connected element`, 'InvalidStateError')
  }

  /* --------------------------------------------------------------- styles */

  /** Writes the per-instance `:host` rule, created lazily. Never touches the style attribute. */
  #style(property: string, value: string | null) {
    let sheet = this.#hostSheet
    if (!sheet) {
      if (value === null) return
      sheet = this.#hostSheet = new CSSStyleSheet()
      adopt(this.#root, sheet)
    }
    // A detached declaration block parses and validates the value, so nothing can escape the rule.
    const declarations = (this.#hostDeclarations ??= document.createElement('div').style)
    if (value === null) declarations.removeProperty(property)
    else declarations.setProperty(property, value)
    // Replace the rule instead of editing it in place: WebKit does not restyle when a value
    // changes inside an adopted sheet's rule.
    sheet.replaceSync(`:host { ${declarations.cssText} }`)
  }

  #clearHostStyle() {
    if (!this.#hostDeclarations?.length) return
    this.#hostDeclarations.cssText = ''
    this.#hostSheet?.replaceSync('')
  }

  static {
    propAccessor = (prop) => ({
      configurable: true,
      enumerable: true,
      get(this: UIElement) {
        return #store in this ? this.#store[prop.key] : undefined
      },
      set(this: UIElement, value: unknown) {
        if (#store in this) this.#set(prop, value)
      },
    })

    defaultValueAccessor = (prop) => ({
      configurable: true,
      enumerable: true,
      get(this: UIElement) {
        return prop.fromAttribute(this.getAttribute(prop.attribute!))
      },
      set(this: UIElement, value: unknown) {
        this.#replay?.delete('defaultValue')
        this.#reflect(prop, value)
      },
    })

    methodStub = (name) => ({
      configurable: true,
      writable: true,
      value(this: UIElement, ...args: unknown[]) {
        return this.#call(name, args)
      },
    })

    formMember = (name) => {
      switch (name) {
        case 'checkValidity':
        case 'reportValidity':
          return {
            configurable: true,
            writable: true,
            value(this: UIElement) {
              return this.#internals[name]()
            },
          }
        case 'name':
          return {
            configurable: true,
            enumerable: true,
            get(this: UIElement) {
              return this.getAttribute('name') ?? ''
            },
            set(this: UIElement, value: unknown) {
              this.#replay?.delete('name')
              this.setAttribute('name', String(value))
            },
          }
        case 'type':
          return {
            configurable: true,
            enumerable: true,
            get(this: UIElement) {
              return this.localName
            },
          }
        default:
          return {
            configurable: true,
            enumerable: true,
            get(this: UIElement) {
              return this.#internals[name]
            },
          }
      }
    }

    formCallbacks = {
      formDisabledCallback: {
        configurable: true,
        writable: true,
        value(this: UIElement, disabled: boolean) {
          // Before mount the component reads `:disabled` at setup.
          if (this.#phase === 'mounted') this.#session?.formDisabled(disabled)
        },
      },
      formResetCallback: {
        configurable: true,
        writable: true,
        value(this: UIElement) {
          const prop = this.#definition.valueProp
          if (prop) {
            this.#dirty = false
            this.#write(prop, prop.fromAttribute(this.getAttribute(prop.attribute!)))
          }
          if (this.#phase === 'mounted') this.#session?.reset()
          else if (this.#phase === 'loading') this.#queue({ kind: 'reset' })
        },
      },
      formStateRestoreCallback: {
        configurable: true,
        writable: true,
        value(this: UIElement, state: unknown, mode: FormStateRestoreMode) {
          const restored = decodeState(state)
          if (this.#phase === 'mounted') {
            this.#session?.restore(restored, mode)
            return
          }
          this.#queue({ kind: 'restore', state: restored, mode })
          this.#activate()
        },
      },
    }

    routeEvent = function (this: UIElement, event: Event) {
      this.#onEvent(event)
    } as EventListener
  }
}

/**
 * Creates the custom element class for a schema. The class owns attributes, properties, states, commands,
 * forms and the shadow template; the schema's Vue component powers the behavior once activated.
 */
export function defineElement<const S extends ElementSchema>(schema: S): ElementConstructor<S> {
  const definition = new Definition(schema)
  // Tooling may evaluate schemas outside a bundler (no DOM, no `import.meta.env`): skip dev checks there.
  const dev = typeof document !== 'undefined' && import.meta.env.DEV
  if (dev) checkSchema(schema)

  const Element = class extends UIElement {}
  Object.defineProperties(Element, {
    name: { value: pascal(schema.tag) },
    tag: { value: schema.tag, enumerable: true },
    schema: { value: schema, enumerable: true },
    observedAttributes: { value: definition.observedAttributes },
    formAssociated: { value: schema.formAssociated === true },
    preload: { value: (options?: { idle?: boolean }) => definition.preload(options), configurable: true, writable: true },
    [DEFINITION]: { value: definition },
  })

  const prototype = Element.prototype
  for (const prop of definition.props) Object.defineProperty(prototype, prop.key, propAccessor(prop))
  if (definition.valueProp && !definition.byKey.has('defaultValue')) {
    Object.defineProperty(prototype, 'defaultValue', defaultValueAccessor(definition.valueProp))
  }
  for (const name of Object.keys(schema.methods ?? {})) {
    if (name in prototype) {
      if (dev) devWarn(schema.tag, `method "${name}" clashes with an existing member and is skipped`)
      continue
    }
    Object.defineProperty(prototype, name, methodStub(name))
  }
  if (schema.formAssociated) {
    for (const name of FORM_MEMBERS) {
      if (!definition.byKey.has(name)) Object.defineProperty(prototype, name, formMember(name))
    }
    Object.defineProperties(prototype, formCallbacks)
  }
  return Element as unknown as ElementConstructor<S>
}
