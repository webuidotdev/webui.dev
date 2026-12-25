import { Signal, effect } from './signal.ts'

export { Signal, effect }
export { attribute } from './attribute.ts'

type Type = StringConstructor | NumberConstructor | BooleanConstructor
type Prop = Type | { type: Type; attribute?: string; default?: string | number }

const spec = (key: string, prop: Prop) => {
  const { type, attribute = key.toLowerCase(), default: fallback } = 'type' in prop ? prop : { type: prop }
  return { type, attribute, fallback: fallback ?? (type === Number ? 0 : '') }
}

// Safe to import on a server, where there is no HTMLElement.
const Base = globalThis.HTMLElement ?? (class {} as typeof HTMLElement)
const sheets = new Map<string, CSSStyleSheet>()

/**
 * The one base class: HTMLElement plus typed attributes, listeners that clean up after themselves,
 * commands and states. Native callbacks keep their names. For a form control add the platform's own
 * `static formAssociated = true` and use `this.internals`.
 */
export class UIElement extends Base {
  /** Properties kept in attributes: `{ open: Boolean, max: { type: Number, default: 10 } }`. */
  static props: Record<string, Prop> = {}
  /** CSS of the shadow root. Without it there is no shadow root. */
  static styles = ''

  static get observedAttributes() {
    return Object.entries(this.props).map(([key, prop]) => spec(key, prop).attribute)
  }

  /** Registers the tag. Does nothing on a server or when the tag is taken. */
  static define(tag: string) {
    if (!globalThis.customElements || customElements.get(tag)) return
    for (const [key, prop] of Object.entries(this.props)) {
      const { type, attribute, fallback } = spec(key, prop)
      Object.defineProperty(this.prototype, key, {
        configurable: true,
        get(this: UIElement) {
          const value = this.#attribute(attribute).get()
          if (type === Boolean) return value !== null
          if (value === null) return fallback
          return type === Number ? Number.parseFloat(value) || 0 : value
        },
        set(this: UIElement, value: unknown) {
          if (type === Boolean) this.toggleAttribute(attribute, Boolean(value))
          else this.setAttribute(attribute, String(value))
        },
      })
    }
    customElements.define(tag, this)
  }

  protected internals = this.attachInternals()
  #attributes = new Map<string, InstanceType<typeof Signal.State<string | null>>>()
  #connection = new AbortController()

  constructor() {
    super()
    const { styles } = this.constructor as typeof UIElement
    if (!styles) return
    let sheet = sheets.get(styles)
    if (!sheet) {
      sheet = new CSSStyleSheet()
      sheet.replaceSync(styles)
      sheets.set(styles, sheet)
    }
    this.attachShadow({ mode: 'open' }).adoptedStyleSheets = [sheet]
  }

  #attribute(name: string) {
    let state = this.#attributes.get(name)
    if (!state) this.#attributes.set(name, (state = new Signal.State(this.getAttribute(name))))
    return state
  }

  /** Aborts when the element leaves the document. */
  get signal() {
    return this.#connection.signal
  }

  connectedCallback() {
    this.#connection = new AbortController()
    // A framework may set a property before the element is defined. Set it again, for real.
    for (const key of Object.keys((this.constructor as typeof UIElement).props)) {
      const early = Object.getOwnPropertyDescriptor(this, key)
      if (!early) continue
      Reflect.deleteProperty(this, key)
      Reflect.set(this, key, early.value)
    }
  }
  disconnectedCallback() {
    this.#connection.abort()
  }
  /** Present, so moveBefore() keeps the element connected. */
  connectedMoveCallback() {}
  attributeChangedCallback(name: string, _old: string | null, value: string | null) {
    this.#attributes.get(name)?.set(value)
  }

  /** addEventListener until the element leaves. */
  protected on<K extends keyof HTMLElementEventMap>(
    target: EventTarget,
    type: K,
    listener: (event: HTMLElementEventMap[K]) => void,
    options?: AddEventListenerOptions,
  ) {
    target.addEventListener(type, listener as EventListener, { ...options, signal: this.signal })
  }
  /** Runs now, and again after a prop or signal it read changes. */
  protected effect(fn: () => void | (() => void)) {
    effect(fn, this.signal)
  }
  /** Answers `<button commandfor="id" command="--name" value="…">`. */
  protected command(name: `--${string}`, run: (value: string, source: HTMLButtonElement | null) => void) {
    this.on(this, 'command', (event) => {
      const source = event.source as HTMLButtonElement | null
      if (event.command === name) run(source?.value ?? '', source)
    })
  }
  /** Turns `:state(name)` on or off. */
  protected state(name: string, on: boolean) {
    this.internals.states[on ? 'add' : 'delete'](name)
  }
  /** Says what happened, with an event that bubbles. */
  protected emit(type: string, detail?: unknown) {
    this.dispatchEvent(new CustomEvent(type, { bubbles: true, detail }))
  }
}

/** One part of a shadow tree: `part('panel', slot)` is `<div part="panel"><slot></slot></div>`. */
export function part(name: string, ...children: Node[]) {
  const element = document.createElement('div')
  element.part.add(name)
  element.append(...children)
  return element
}

declare global {
  interface HTMLElementEventMap {
    command: CommandEvent
  }
}
