// The public behavior contract: Lit's ReactiveController protocol. Every element `defineElement()`
// creates is a host, authors make their own custom elements hosts with `ControllerHost`, and Lit
// elements are hosts already, so one controller works in all three. `ScopeController` turns a
// composable (a function that sets up reactive effects) into a controller: it runs while the host
// is connected, in an effect scope that stops when the host disconnects.
import { effectScope, onScopeDispose, type EffectScope } from '../reactivity'

/** A behavior attached to a host element (Lit's `ReactiveController`). Every hook is optional. */
export interface ReactiveController {
  hostConnected?(): void
  hostDisconnected?(): void
  hostUpdate?(): void
  hostUpdated?(): void
}

/** An element that runs controllers (Lit's `ReactiveControllerHost`). */
export interface ReactiveControllerHost {
  addController(controller: ReactiveController): void
  removeController(controller: ReactiveController): void
  requestUpdate(): void
  readonly updateComplete: Promise<boolean>
}

/** The controllers of one host and their lifecycle; shared by the element class and the mixin. */
export class Controllers {
  readonly #controllers = new Set<ReactiveController>()
  #connected = false
  #update: Promise<boolean> | undefined

  add(controller: ReactiveController) {
    this.#controllers.add(controller)
    if (this.#connected) controller.hostConnected?.()
  }

  remove(controller: ReactiveController) {
    this.#controllers.delete(controller)
  }

  connected() {
    this.#connected = true
    for (const controller of this.#controllers) controller.hostConnected?.()
  }

  disconnected() {
    this.#connected = false
    for (const controller of this.#controllers) controller.hostDisconnected?.()
  }

  /** Batches `hostUpdate` and `hostUpdated` into one microtask, as Lit's update cycle does. */
  request() {
    this.#update ??= Promise.resolve().then(() => {
      this.#update = undefined
      for (const controller of this.#controllers) controller.hostUpdate?.()
      for (const controller of this.#controllers) controller.hostUpdated?.()
      return true
    })
  }

  get complete() {
    return this.#update ?? Promise.resolve(true)
  }
}

/** A custom element class, with the callbacks a subclass may call through to. */
type ElementClass = abstract new (...args: any[]) => HTMLElement & {
  connectedCallback?(): void
  disconnectedCallback?(): void
}

/**
 * Makes a custom element class a controller host:
 * `class Rating extends ControllerHost(HTMLElement) { constructor() { super(); new ScopeController(this, …) } }`.
 * Call `super.connectedCallback()` and `super.disconnectedCallback()` if you override them.
 */
export function ControllerHost<T extends ElementClass>(Base: T) {
  abstract class Host extends Base implements ReactiveControllerHost {
    readonly #controllers = new Controllers()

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

    override connectedCallback() {
      super.connectedCallback?.()
      this.#controllers.connected()
    }

    override disconnectedCallback() {
      super.disconnectedCallback?.()
      this.#controllers.disconnected()
    }
  }
  return Host
}

/**
 * Runs a composable while its host is connected: `setup` in a fresh effect scope on every
 * connection, stopped on disconnection, so listeners, observers and watchers clean up with it.
 * A function `setup` returns runs as cleanup too.
 */
export class ScopeController implements ReactiveController {
  readonly #setup: () => void | (() => void)
  #scope: EffectScope | undefined

  constructor(host: ReactiveControllerHost, setup: () => void | (() => void)) {
    this.#setup = setup
    host.addController(this)
  }

  hostConnected() {
    this.#scope?.stop()
    this.#scope = effectScope(true)
    this.#scope.run(() => {
      const cleanup = this.#setup()
      if (typeof cleanup === 'function') onScopeDispose(cleanup)
    })
  }

  hostDisconnected() {
    this.#scope?.stop()
    this.#scope = undefined
  }
}
