import { getCurrentScope, onScopeDispose, shallowRef, type Ref } from './reactivity'
import { declared, devWarn, isPopoverCommand, names, warnOnce } from './dev'
import { dispatchOn, isNativeEvent, isRoutedEvent } from './events'
import { encodeState } from './forms'
import type { Definition } from './schema'
import type {
  ActivationInfo,
  ElementConstructor,
  ElementContext,
  ElementSchema,
  FormStateRestoreMode,
  PropsOf,
  ReconnectKind,
} from './types'

type ContextProps<T> = T extends ElementConstructor<ElementSchema> ? PropsOf<T> : T extends object ? T : never

/** The mount whose behavior is setting up: what `useElement()` and `useId()` read. */
interface Mounting {
  // explicit: one slot serves every element, whatever its props
  readonly context: ElementContext<any>
  nextId(): string
}

let mounting: Mounting | undefined

/** Runs a behavior's setup with its element context current, as Vue's `provide` did for a component. */
export function runSetup<T>(state: Mounting, setup: () => T): T {
  const previous = mounting
  mounting = state
  try {
    return setup()
  } finally {
    mounting = previous
  }
}

/**
 * The element context inside a behavior mounted by `defineElement()`, during its setup.
 * Type the props with the element class (`useElement<typeof SheetView>()`) or a props type.
 */
export function useElement<T = Record<string, unknown>>(): ElementContext<ContextProps<T>> {
  if (!mounting) throw new Error('useElement() must be called while a behavior mounted by defineElement() sets up')
  return mounting.context
}

/** Whether a behavior is setting up, so `useElement()` and `useId()` can be called. */
export const inElement = () => mounting !== undefined

/**
 * An id unique to the element instance, during setup: `<tag>-<n>-<i>`, stable across remounts of
 * the same instance (the counter restarts each mount, like Vue's `useId()`).
 */
export function useId() {
  if (!mounting) throw new Error('useId() must be called while a behavior mounted by defineElement() sets up')
  return mounting.nextId()
}

/** What an element instance hands to the session of one mount. */
export interface ElementRuntime {
  readonly host: HTMLElement
  readonly root: ShadowRoot
  readonly internals: ElementInternals
  readonly props: object
  readonly definition: Definition
  /** Writes one property of the per-instance `:host` rule. */
  style(property: string, value: string | null): void
  /** Writes the value prop; `dirty: false` leaves input semantics as they are. */
  setValue(value: unknown, dirty: boolean): void
  /** When and how this mount was activated. */
  readonly activation: ActivationInfo
}

type Handler<A extends unknown[] = [Event]> = (...args: A) => void

// explicit: exposed methods take arbitrary arguments; the schema only documents them
type Method = (...args: any[]) => unknown

function invoke<A extends unknown[]>(handlers: Set<Handler<A>> | undefined, ...args: A) {
  if (!handlers?.size) return
  // Like DOM listener lists: handlers added during delivery wait for the next event,
  // handlers removed during delivery don't run.
  for (const handler of Array.from(handlers)) {
    if (!handlers.has(handler)) continue
    try {
      handler(...args)
    } catch (error) {
      // Same as a throwing event listener: reported, the other handlers still run.
      reportError(error)
    }
  }
}

/**
 * State that lives for one mount of the component: handler registries, slot refs and cleanups.
 * The element routes host events, form callbacks and method calls into it.
 */
export class Session {
  readonly context: ElementContext
  readonly #commands = new Map<string, Set<Handler<[CommandEvent]>>>()
  readonly #listeners = new Map<string, Set<Handler>>()
  readonly #resets = new Set<Handler<[]>>()
  readonly #restores = new Set<Handler<[unknown, FormStateRestoreMode]>>()
  readonly #disabled = new Set<Handler<[boolean]>>()
  readonly #reconnects = new Set<Handler<[ReconnectKind]>>()
  readonly #methods = new Map<string, Method>()
  readonly #slots = new Map<string, Ref<Element[]>>()
  readonly #parts = new Map<string, HTMLElement>()
  #cleanups: (() => void)[] = []

  constructor(runtime: ElementRuntime) {
    this.context = this.#create(runtime)
  }

  /** Delivers a host event (live or replayed) to `on()` and `onCommand()` handlers. */
  deliver(event: Event) {
    if (event.type === 'command') invoke(this.#commands.get((event as CommandEvent).command), event as CommandEvent)
    invoke(this.#listeners.get(event.type), event)
  }

  reset() {
    invoke(this.#resets)
  }

  restore(state: unknown, mode: FormStateRestoreMode) {
    invoke(this.#restores, state, mode)
  }

  formDisabled(disabled: boolean) {
    invoke(this.#disabled, disabled)
  }

  reconnect(kind: ReconnectKind) {
    invoke(this.#reconnects, kind)
  }

  call(tag: string, name: string, args: unknown[]) {
    const method = this.#methods.get(name)
    if (!method) throw new TypeError(`[${tag}] ${name}() is not implemented by the component`)
    return method(...args)
  }

  dispose() {
    for (const cleanup of this.#cleanups.splice(0)) cleanup()
    this.#commands.clear()
    this.#listeners.clear()
    this.#resets.clear()
    this.#restores.clear()
    this.#disabled.clear()
    this.#reconnects.clear()
    this.#methods.clear()
    this.#slots.clear()
    this.#parts.clear()
  }

  /** Adds `value` to `set` until the current effect scope (usually the component) is disposed. */
  #add<T>(set: Set<T>, value: T) {
    set.add(value)
    const remove = () => void set.delete(value)
    if (getCurrentScope()) onScopeDispose(remove)
    return remove
  }

  // Arrow functions: every member works when destructured from `useElement()`.
  #create(runtime: ElementRuntime): ElementContext {
    const { host, root, internals, definition } = runtime
    const schema = definition.schema
    const tag = host.localName
    const dev = import.meta.env.DEV

    const listen = <T>(registry: Map<string, Set<T>>, key: string, handler: T) => {
      let handlers = registry.get(key)
      if (!handlers) registry.set(key, (handlers = new Set()))
      return this.#add(handlers, handler)
    }

    return {
      host,
      root,
      internals,
      props: runtime.props as Record<string, unknown>,

      part: (name) => {
        let node = this.#parts.get(name)
        if (!node) {
          node = root.querySelector<HTMLElement>(`[part~="${CSS.escape(name)}"]`) ?? undefined
          if (!node) throw new Error(`[${tag}] the shadow template has no part "${name}"`)
          this.#parts.set(name, node)
        }
        return node
      },

      slotted: (name) => {
        const key = name ?? ''
        const cached = this.#slots.get(key)
        if (cached) return cached
        const slot = root.querySelector<HTMLSlotElement>(
          name ? `slot[name="${CSS.escape(name)}"]` : 'slot:not([name]), slot[name=""]',
        )
        const list = shallowRef<Element[]>(slot ? slot.assignedElements({ flatten: true }) : [])
        this.#slots.set(key, list)
        if (!slot) {
          if (dev) devWarn(tag, `slotted(${name ? `"${name}"` : ''}) found no such slot in the shadow template`)
          return list
        }
        const update = () => {
          const next = slot.assignedElements({ flatten: true })
          const current = list.value
          if (next.length !== current.length || next.some((node, index) => node !== current[index])) list.value = next
        }
        slot.addEventListener('slotchange', update)
        this.#cleanups.push(() => slot.removeEventListener('slotchange', update))
        return list
      },

      state: (name, on) => {
        const states = internals.states
        if (on === undefined) return states.has(name)
        if (dev && !declared(schema.states, name)) {
          warnOnce(definition, tag, `state:${name}`, `state "${name}" is not declared in schema.states`)
        }
        if (on) states.add(name)
        else states.delete(name)
        return on
      },

      setVar: (name, value) => {
        if (dev && !name.startsWith('--')) devWarn(tag, `setVar("${name}") needs a custom property name ("--…")`)
        runtime.style(name, value)
      },

      hostStyle: (property, value) => runtime.style(property, value),

      dispatch: (type, init) => {
        if (dev && !init?.event && !isNativeEvent(type) && !schema.events?.[type]) {
          warnOnce(definition, tag, `event:${type}`, `event "${type}" is not declared in schema.events`)
        }
        return dispatchOn(host, tag, type, init)
      },

      on: (type: string, handler: Handler) => {
        if (isRoutedEvent(type)) return listen(this.#listeners, type, handler)
        host.addEventListener(type, handler)
        const remove = () => host.removeEventListener(type, handler)
        this.#cleanups.push(remove)
        if (getCurrentScope()) onScopeDispose(remove)
        return remove
      },

      onCommand: (command, handler) => {
        if (dev && !isPopoverCommand(command) && !names(schema.commands).includes(command)) {
          warnOnce(definition, tag, `command:${command}`, `command "${command}" is not declared in schema.commands`)
        }
        return listen(this.#commands, command, handler)
      },

      onFormReset: (fn) => this.#add(this.#resets, fn),

      onFormStateRestore: (fn) => this.#add(this.#restores, fn),

      onFormDisabled: (fn) => this.#add(this.#disabled, fn),

      onReconnect: (fn) => this.#add(this.#reconnects, fn),

      setValue: (value, options) => {
        if (dev && !definition.valueProp) devWarn(tag, 'setValue() needs a `value` prop with an attribute')
        runtime.setValue(value, options?.dirty ?? true)
      },

      activation: runtime.activation,

      setFormValue: (value, state) => {
        if (state === undefined) internals.setFormValue(value)
        else internals.setFormValue(value, encodeState(state))
      },

      setValidity: (flags, message, anchor) => internals.setValidity(flags, message, anchor),

      expose: (methods) => {
        for (const [name, method] of Object.entries(methods)) {
          if (dev && !schema.methods?.[name]) {
            warnOnce(definition, tag, `method:${name}`, `method "${name}" is not declared in schema.methods`)
          }
          this.#methods.set(name, method)
        }
      },

      warn: (message) => {
        if (dev) devWarn(tag, message)
      },
    }
  }
}
