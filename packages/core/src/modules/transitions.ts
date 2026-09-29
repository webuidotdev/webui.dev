// `webui.dev/transitions`: view transitions with the fallbacks the platform needs.
// Element-scoped (`el.startViewTransition`, Chromium 147) → document (Baseline 2025) → instant update.
// Reduced motion always updates instantly. Focus lost during the update is restored.

/** The element a morph ends on, or a function that finds it once the update has run. */
export type MorphTarget = Element | (() => Element | null | undefined)

export interface TransitionOptions {
  /** Run an element-scoped transition on this element where supported; otherwise the whole document transitions. */
  scope?: Element | null
  /** Transition types for `:active-view-transition-type()`; ignored where types are unsupported. */
  types?: readonly string[]
  /** Morph `from` into `to`: both get one temporary `view-transition-name`, removed when the transition ends. */
  morph?: readonly [from: Element, to: MorphTarget]
}

/** Mirrors `ViewTransition`, including when no transition runs. */
export interface TransitionResult {
  /** Settles when the update has run. Rejects when the update throws. */
  readonly updateCallbackDone: Promise<void>
  /** Settles when the animation is about to start. Rejects (silently) when no transition runs. */
  readonly ready: Promise<void>
  /** Settles when the transition has finished and temporary names are removed. */
  readonly finished: Promise<void>
  skipTransition(): void
}

type Update = () => unknown

/** Element-scoped view transitions (CSS View Transitions 2) are not in the DOM typings yet. */
interface ScopedTransitionHost extends Element {
  startViewTransition(options?: Update | StartViewTransitionOptions): ViewTransition
}

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'
const MORPH_PREFIX = 'ui-morph-'
let sequence = 0

const noop = () => {}

function reducedMotion() {
  return typeof matchMedia === 'function' && matchMedia(REDUCED_MOTION).matches
}

function supportsTypes() {
  return typeof ViewTransition !== 'undefined' && 'types' in ViewTransition.prototype
}

function isScopedHost(scope: Element): scope is ScopedTransitionHost {
  return 'startViewTransition' in scope && typeof scope.startViewTransition === 'function'
}

/** The focused element, looking through open shadow roots. */
function deepActiveElement(root: DocumentOrShadowRoot = document): Element | null {
  const active = root.activeElement
  return active?.shadowRoot ? (deepActiveElement(active.shadowRoot) ?? active) : active
}

/** Puts focus back on `previous` when the update dropped it (for example when a moved node blurred). */
function restoreFocus(previous: Element | null) {
  if (!(previous instanceof HTMLElement || previous instanceof SVGElement)) return
  const doc = previous.ownerDocument
  const active = doc.activeElement
  const lost = !active || active === doc.body || active === doc.documentElement
  if (!lost || !previous.isConnected || previous.closest('[inert]')) return
  previous.focus({ preventScroll: true })
}

/**
 * Gives `element` a view-transition-name through an adopted stylesheet, so the author's
 * `style` attribute is never touched. Elements without an `id` get a temporary one.
 * Returns an idempotent cleanup.
 */
function assignName(element: Element, name: string) {
  const root = element.getRootNode()
  if (!(root instanceof Document || root instanceof ShadowRoot)) return noop
  let id = element.id
  const temporary = !id
  if (temporary) {
    id = `${name}-target`
    element.id = id
  }
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(`@layer ui.mechanics { #${CSS.escape(id)} { view-transition-name: ${name} !important; } }`)
  root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet]
  return () => {
    root.adoptedStyleSheets = root.adoptedStyleSheets.filter((entry) => entry !== sheet)
    if (temporary && element.id === id) element.removeAttribute('id')
  }
}

function resolveTarget(target: MorphTarget) {
  return typeof target === 'function' ? (target() ?? null) : target
}

/** Runs the update without a transition and returns a result shaped like a skipped transition. */
function instant(update: Update): TransitionResult {
  const previous = deepActiveElement()
  const run = (async () => {
    await update()
    restoreFocus(previous)
  })()
  // Only `updateCallbackDone` reports an error from the update; the other promises stay quiet.
  const updateCallbackDone = run.then(noop)
  const finished = run.then(noop)
  finished.catch(noop)
  const ready = Promise.reject(new DOMException('Transition was skipped', 'AbortError'))
  ready.catch(noop)
  return { updateCallbackDone, ready, finished, skipTransition: noop }
}

/**
 * Runs `update` inside a view transition, choosing the best one available:
 * element-scoped on `scope`, then document-wide, then an instant update.
 * Under `prefers-reduced-motion: reduce` the update always happens instantly.
 */
// explicit: both paths return the same documented `ViewTransition`-like shape
export function transition(update: Update, options: TransitionOptions = {}): TransitionResult {
  const { scope, types, morph: pair } = options
  const host = scope && isScopedHost(scope) ? scope : null
  const start = (argument: Update | StartViewTransitionOptions) =>
    host ? host.startViewTransition(argument) : document.startViewTransition(argument)
  if (reducedMotion() || (!host && typeof document.startViewTransition !== 'function')) return instant(update)

  const previous = deepActiveElement()
  const cleanups: Array<() => void> = []
  const cleanup = () => {
    for (const fn of cleanups.splice(0)) fn()
  }

  let callback = update
  if (pair) {
    const [from, to] = pair
    const name = `${MORPH_PREFIX}${++sequence}`
    const unnameFrom = assignName(from, name)
    // Runs at the end too, in case the update throws before the swap.
    cleanups.push(unnameFrom)
    callback = async () => {
      await update()
      const target = resolveTarget(to)
      if (!target || target === from) return
      unnameFrom()
      cleanups.push(assignName(target, name))
    }
  }

  const run = async () => {
    await callback()
    restoreFocus(previous)
  }

  let started: ViewTransition
  try {
    started = start(types?.length && supportsTypes() ? { update: run, types: [...types] } : run)
  } catch {
    cleanup()
    return instant(update)
  }

  started.ready.catch(noop)
  const finished = started.finished.finally(cleanup)
  finished.catch(noop)
  return {
    updateCallbackDone: started.updateCallbackDone,
    ready: started.ready,
    finished,
    skipTransition: () => started.skipTransition(),
  }
}

/**
 * Morphs `from` into `to` while `update` runs: the pair shares one temporary
 * `view-transition-name`, so the browser animates position, size and content between them.
 * `to` may be a function when the target only exists after the update.
 */
export function morph(from: Element, to: MorphTarget, update: Update, options: Omit<TransitionOptions, 'morph'> = {}) {
  return transition(update, { ...options, morph: [from, to] })
}
