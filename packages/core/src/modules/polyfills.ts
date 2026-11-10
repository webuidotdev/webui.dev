// `webui.dev/polyfills`: loads the 🧩 polyfills only where the platform lacks the feature.
//
//   import { ready } from 'webui.dev/polyfills'
//   await ready // top-level await: everything below runs with the features in place
//
// Each polyfill is a dynamic import, so engines that have the feature never download it.

export type PolyfillName = 'interestfor' | 'closedby' | 'invokers' | 'closewatcher' | 'focusgroup'

/** `native`: the platform has it. `polyfill`: loaded. `error`: the polyfill failed to load. */
export type PolyfillStatus = 'native' | 'polyfill' | 'error'

export type PolyfillReport = Record<PolyfillName, PolyfillStatus>

/** Which features are missing right now. */
export function missing() {
  const button = typeof HTMLButtonElement === 'undefined' ? undefined : HTMLButtonElement.prototype
  const dialog = typeof HTMLDialogElement === 'undefined' ? undefined : HTMLDialogElement.prototype
  return {
    interestfor: !!button && !('interestForElement' in button),
    closedby: !!dialog && !('closedBy' in dialog),
    invokers: !!button && !('commandForElement' in button),
    closewatcher: typeof window !== 'undefined' && !('CloseWatcher' in window),
    // The explainer reflects the attribute as `focusGroup`; early builds used the lowercase name.
    focusgroup: typeof HTMLElement !== 'undefined' && !('focusGroup' in HTMLElement.prototype) && !('focusgroup' in HTMLElement.prototype),
  }
}

type CloseWatcherHandler = ((this: CloseWatcherShim, event: Event) => unknown) | null

/** Watchers created and not yet destroyed, oldest first; Escape goes to the newest. */
const stack: CloseWatcherShim[] = []
/** Stands in for the spec's history-action activation: a cancelable `cancel` needs a user activation since the last one. */
let activation = false
let listening = false

function listen() {
  if (listening || typeof window === 'undefined') return
  listening = true
  // Like the spec's activation-triggering input: trusted, and Escape itself doesn't count.
  const activate = (event: Event) => {
    if (!event.isTrusted || (event instanceof KeyboardEvent && event.key === 'Escape')) return
    activation = true
  }
  for (const type of ['pointerdown', 'keydown'] as const) window.addEventListener(type, activate, { capture: true })
  window.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
    const watcher = stack.at(-1)
    if (!watcher) return
    // Handled here, so a native <dialog> or popover underneath doesn't also close.
    event.preventDefault()
    watcher.requestClose()
  })
}

/**
 * A small `CloseWatcher` for engines without one (Safari): Escape closes the newest watcher.
 * Android back-gesture integration (history) is intentionally not emulated.
 */
export class CloseWatcherShim extends EventTarget {
  #active = true
  #oncancel: CloseWatcherHandler = null
  #onclose: CloseWatcherHandler = null

  constructor(options: { signal?: AbortSignal } = {}) {
    super()
    listen()
    const { signal } = options
    if (signal?.aborted) {
      this.#active = false
      return
    }
    stack.push(this)
    signal?.addEventListener('abort', () => this.destroy(), { once: true })
  }

  /** Fires `cancel` (cancelable only after a user activation), then closes unless it was canceled. */
  requestClose() {
    if (!this.#active) return
    const cancelable = activation
    const cancel = new Event('cancel', { cancelable })
    if (cancelable) activation = false
    this.dispatchEvent(cancel)
    if (cancel.defaultPrevented || !this.#active) return
    this.close()
  }

  /** Destroys the watcher and fires `close`. */
  close() {
    if (!this.#active) return
    this.destroy()
    this.dispatchEvent(new Event('close'))
  }

  /** Stops watching without events. */
  destroy() {
    this.#active = false
    const index = stack.indexOf(this)
    if (index >= 0) stack.splice(index, 1)
  }

  get oncancel() {
    return this.#oncancel
  }

  set oncancel(handler: CloseWatcherHandler) {
    this.#oncancel = this.#swap('cancel', this.#oncancel, handler)
  }

  get onclose() {
    return this.#onclose
  }

  set onclose(handler: CloseWatcherHandler) {
    this.#onclose = this.#swap('close', this.#onclose, handler)
  }

  #swap(type: string, previous: CloseWatcherHandler, next: CloseWatcherHandler) {
    if (previous) this.removeEventListener(type, previous as EventListener)
    const handler = typeof next === 'function' ? next : null
    if (handler) this.addEventListener(type, handler as EventListener)
    return handler
  }
}

/** The inline <style> interestfor@1.0.8 adds: `@property` rules for its `--interest-delay*` properties. */
const INTEREST_STYLE = /@property\s+--interest-delay/

function adoptCss(css: string) {
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(css)
  document.adoptedStyleSheets.push(sheet)
}

/**
 * Keeps a polyfill's inline <style> out of the document. A strict `style-src` (no 'unsafe-inline')
 * blocks an inline <style> and reports a violation the moment it is inserted, so moving it
 * afterwards is too late. While capturing, `document.head.appendChild` hands a matching <style>
 * to a constructable stylesheet adopted by the document, which CSP allows. The returned
 * function stops capturing and moves any matching <style> that got in another way.
 */
function captureStyles(matches: RegExp) {
  const { head } = document
  if (!head) return () => {}
  const own = Object.getOwnPropertyDescriptor(head, 'appendChild')
  const append = head.appendChild
  Object.defineProperty(head, 'appendChild', {
    configurable: true,
    writable: true,
    value<T extends Node>(this: HTMLHeadElement, node: T): T {
      if (!(node instanceof HTMLStyleElement) || !matches.test(node.textContent ?? '')) return append.call(this, node) as T
      adoptCss(node.textContent ?? '')
      return node
    },
  })
  return () => {
    if (own) Object.defineProperty(head, 'appendChild', own)
    else Reflect.deleteProperty(head, 'appendChild')
    for (const style of document.querySelectorAll('style')) {
      if (!matches.test(style.textContent ?? '')) continue
      adoptCss(style.textContent ?? '')
      style.remove()
    }
  }
}

/** An invoker the polyfill would pick for a click: the first `button[commandfor]` or `button[command]` in the path. */
const INVOKER = 'button[commandfor], button[command]'
let warnedIncomplete = false

/**
 * invokers-polyfill@1.0.4 throws from its click listener when a button has `command` without
 * `commandfor` (or the reverse). Natively such a button does nothing, and in-content command
 * buttons (`<button command="--dismiss">` inside a toast) are common, so the throw is a trap. The
 * polyfill registers one capture click listener on the document while `apply()` runs; two listeners
 * registered around that call hide such a button from that listener only (the path it reads skips
 * the button), then restore the event. The polyfill then skips the click, as the platform does.
 * Shadow-root listeners the polyfill adds later skip events the document listener has seen.
 * Returns the function to call once `apply()` has returned.
 */
function guardIncompleteInvokers() {
  const hidden = new WeakSet<Event>()
  const before = (event: Event) => {
    if (event.type !== 'click') return
    const path = event.composedPath()
    const source = path.find((node): node is Element => node instanceof Element && node.matches(INVOKER))
    if (!source || source.hasAttribute('command') === source.hasAttribute('commandfor')) return
    if (import.meta.env?.DEV && !warnedIncomplete) {
      warnedIncomplete = true
      console.warn('[polyfills] a button with `command` needs `commandfor` (and the reverse); the click runs no command.', source)
    }
    hidden.add(event)
    const rest = path.filter((node) => node !== source)
    Object.defineProperty(event, 'composedPath', { configurable: true, value: () => rest })
  }
  const after = (event: Event) => {
    if (!hidden.has(event)) return
    hidden.delete(event)
    // The own property shadowed Event.prototype.composedPath; later listeners see the real path.
    Reflect.deleteProperty(event, 'composedPath')
  }
  document.addEventListener('click', before, { capture: true })
  return () => document.addEventListener('click', after, { capture: true })
}

async function load(name: PolyfillName) {
  switch (name) {
    case 'interestfor': {
      const release = captureStyles(INTEREST_STYLE)
      try {
        // @ts-expect-error: the package ships no types; importing it installs the polyfill.
        await import('interestfor')
      } catch (error) {
        release()
        throw error
      }
      // It adds its <style> right away once the page has loaded, otherwise from its own `load`
      // listener, which runs before this one.
      if (document.readyState === 'complete') release()
      else window.addEventListener('load', release, { once: true })
      return
    }
    case 'closedby': {
      const polyfill = await import('dialog-closedby-polyfill')
      if (!polyfill.isSupported()) polyfill.apply()
      return
    }
    case 'invokers': {
      const polyfill = await import('invokers-polyfill/fn')
      // `isPolyfilled()` is also true where there is no CommandEvent at all (Safari 18), so it
      // only tells "already polyfilled" apart when a CommandEvent exists.
      const polyfilled = 'CommandEvent' in globalThis && polyfill.isPolyfilled()
      if (!polyfill.isSupported() && !polyfilled) {
        const unguard = guardIncompleteInvokers()
        try {
          polyfill.apply()
        } finally {
          unguard()
        }
      }
      return
    }
    case 'focusgroup': {
      const { applyFocusgroup } = await import('../polyfills/focusgroup')
      applyFocusgroup()
      return
    }
    case 'closewatcher':
      Object.defineProperty(window, 'CloseWatcher', { value: CloseWatcherShim, configurable: true, writable: true })
  }
}

let loading: Promise<PolyfillReport> | undefined // explicit: assigned on the first call

/** Loads every missing polyfill once; later calls return the same promise. It never rejects. */
export function loadPolyfills() {
  loading ??= (async () => {
    const needed = missing()
    const names = Object.keys(needed) as PolyfillName[] // explicit: Object.keys widens to string[]
    const entries = await Promise.all(
      names.map(async (name) => {
        if (!needed[name]) return [name, 'native'] as const
        try {
          await load(name)
          return [name, 'polyfill'] as const
        } catch (error) {
          if (import.meta.env?.DEV) console.warn(`[polyfills] ${name} failed to load`, error)
          return [name, 'error'] as const
        }
      }),
    )
    return Object.fromEntries(entries) as PolyfillReport // explicit: fromEntries loses the key type
  })()
  return loading
}

const SERVER: PolyfillReport = { interestfor: 'native', closedby: 'native', invokers: 'native', closewatcher: 'native', focusgroup: 'native' }

/** Settles when every missing polyfill has loaded. Loading starts as soon as this module is imported (not on the server). */
export const ready = typeof window === 'undefined' ? Promise.resolve(SERVER) : loadPolyfills()
