// `webui.dev/transitions`: view transitions with the fallbacks the platform needs.
// Element-scoped (`el.startViewTransition`, Chromium 147) → document (Baseline 2025) → for a morph,
// a Web Animations FLIP of the target → instant update. Reduced motion always updates instantly.
// Focus lost during the update is restored. A scope whose element-scoped transition the engine
// aborts (`InvalidStateError`) falls back to a document transition, for that change when the
// update hasn't run yet, and for every later one.
//
// A morph pins both snapshots to the corner where the smaller box sits in the larger one (the
// button's corner of its panel), measured from the boxes themselves: opening and closing use the
// same corner, so the reverse mirrors the forward wherever anchoring placed the panel.

/** The element a morph ends on, or a function that finds it once the update has run. */
export type MorphTarget = Element | (() => Element | null | undefined)

export interface TransitionOptions {
  /** Run an element-scoped transition on this element where supported; otherwise the whole document transitions. */
  scope?: Element | null
  /**
   * `false` keeps `scope` for `forward` and `interruptible` but always runs a document transition
   * (for scopes the engine can't transition reliably). Default `true`.
   */
  scoped?: boolean
  /** Transition types for `:active-view-transition-type()`; ignored where types are unsupported. */
  types?: readonly string[]
  /** Morph `from` into `to`: both get one temporary `view-transition-name`, removed when the transition ends. */
  morph?: readonly [from: Element, to: MorphTarget]
  /**
   * The `view-transition-class` both morph elements get with their name, so styles reach
   * `::view-transition-group(.morph)` without matching every named element. Default `morph`,
   * except on an element that already has a class; `''` writes none.
   */
  className?: string
  /**
   * Custom properties to copy from `scope` to the document's `::view-transition` when the
   * transition runs document-wide: its pseudo-elements inherit from the root, not the scope, so
   * values set on the scope (or an ancestor below the root) would be lost there.
   */
  forward?: readonly string[]
  /**
   * The page stays live while it plays: the transition's pseudo-elements take no pointer events,
   * so a press reaches the page (and a second change interrupts the first). An element-scoped
   * transition covers its scope with snapshots, so a press inside the scope skips it.
   */
  interruptible?: boolean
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
const DEFAULT_MORPH_CLASS = 'morph'
let sequence = 0

/**
 * Scopes whose element-scoped transition was aborted by the engine (`ready` rejected with
 * `InvalidStateError`: Chromium's "prepaint layout check failed"). They transition document-wide
 * from then on.
 */
const brokenScopes = new WeakSet<Element>()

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
 * Gives `element` a view-transition-name (and a view-transition-class) through an adopted
 * stylesheet, so the author's `style` attribute is never touched. Elements without an `id` get a
 * temporary one. Returns an idempotent cleanup.
 */
function assignName(element: Element, name: string, className: string | undefined) {
  const root = element.getRootNode()
  if (!(root instanceof Document || root instanceof ShadowRoot)) return noop
  let id = element.id
  const temporary = !id
  if (temporary) {
    id = `${name}-target`
    element.id = id
  }
  const sheet = new CSSStyleSheet()
  // The default class gives way to a class the element already has (the author's, or an element's own rule).
  const own = className === undefined ? getComputedStyle(element).getPropertyValue('view-transition-class').trim() : ''
  const chosen = className ?? (own && own !== 'none' ? '' : DEFAULT_MORPH_CLASS)
  const classes = chosen.trim() ? ` view-transition-class: ${chosen.trim().split(/\s+/).map((entry) => CSS.escape(entry)).join(' ')} !important;` : ''
  sheet.replaceSync(`@layer ui.mechanics { #${CSS.escape(id)} { view-transition-name: ${name} !important;${classes} } }`)
  root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet]
  return () => {
    root.adoptedStyleSheets = root.adoptedStyleSheets.filter((entry) => entry !== sheet)
    if (temporary && element.id === id) element.removeAttribute('id')
  }
}

/** Adopts `text` in `root` until the returned cleanup runs. */
function adopt(root: Document | ShadowRoot, text: string) {
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(text)
  root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet]
  return () => {
    root.adoptedStyleSheets = root.adoptedStyleSheets.filter((entry) => entry !== sheet)
  }
}

/**
 * The `object-position` that keeps a morph's snapshots still: the corner (or edge centre) of the
 * larger box where the smaller one sits. The same for both directions of a morph.
 */
export function anchorCorner(a: DOMRectReadOnly, b: DOMRectReadOnly) {
  const [big, small] = a.width * a.height >= b.width * b.height ? [a, b] : [b, a]
  const near = 1
  const x = small.left <= big.left + near ? 'left' : small.right >= big.right - near ? 'right' : 'center'
  const y = small.top + small.height / 2 <= big.top + big.height / 2 ? 'top' : 'bottom'
  return `${x} ${y}`
}

/** Pins the morph's snapshots to `corner` for this transition. */
function pinSnapshots(root: Document | ShadowRoot, name: string, corner: string) {
  return adopt(root, `@layer ui.mechanics { ::view-transition-old(${name}), ::view-transition-new(${name}) { object-position: ${corner}; } }`)
}

/** A duration token in milliseconds (`750ms`, `0.75s`), or `fallback`. */
function milliseconds(value: string, fallback: number) {
  const number = Number.parseFloat(value)
  if (!Number.isFinite(number)) return fallback
  return value.trim().endsWith('ms') ? number : number * 1000
}

/**
 * Engines without view transitions: the target grows out of `from`'s box (a FLIP with Web
 * Animations) and fades in, on the default spring. Closing mirrors it (the invoker grows back out
 * of the panel's box); a target that is missing or hidden after the update just updates.
 */
function flip(update: Update, from: Element, to: MorphTarget): TransitionResult {
  const previous = deepActiveElement()
  const first = from.getBoundingClientRect()
  let animation: Animation | undefined
  let skipped = false
  const updateCallbackDone = (async () => {
    await update()
    restoreFocus(previous)
    const target = resolveTarget(to)
    if (skipped || !target || target === from || !target.isConnected || typeof target.animate !== 'function') return
    const last = target.getBoundingClientRect()
    if (!first.width || !first.height || !last.width || !last.height) return
    const style = getComputedStyle(target)
    const duration = milliseconds(style.getPropertyValue('--spring-default-duration'), 400)
    const easing = style.getPropertyValue('--spring-default').trim() || 'cubic-bezier(0.23, 1, 0.32, 1)'
    const start = `translate(${first.left - last.left}px, ${first.top - last.top}px) scale(${first.width / last.width}, ${first.height / last.height})`
    animation = target.animate(
      [
        { transformOrigin: 'top left', transform: start, opacity: 0 },
        { transformOrigin: 'top left', transform: 'none', opacity: 1 },
      ],
      { duration, easing },
    )
  })()
  const ready = updateCallbackDone.then(() => {
    if (!animation) throw new DOMException('Transition was skipped', 'AbortError')
  })
  ready.catch(noop)
  const finished = updateCallbackDone.then(async () => {
    await animation?.finished.catch(noop)
  })
  finished.catch(noop)
  return {
    updateCallbackDone,
    ready,
    finished,
    skipTransition: () => {
      skipped = true
      animation?.finish()
    },
  }
}

/** The custom properties of `from`, set on the document's `::view-transition` for the transition. */
function forwardTokens(from: Element, names: readonly string[]) {
  const style = getComputedStyle(from)
  const declarations = names
    .map((name) => [name, style.getPropertyValue(name).trim()] as const)
    .filter(([name, value]) => name.startsWith('--') && value && !/[{};]/.test(value))
    .map(([name, value]) => `${name}: ${value};`)
    .join(' ')
  if (!declarations) return noop
  return adopt(from.ownerDocument, `@layer ui.mechanics { :root::view-transition { ${declarations} } }`)
}

/** The pseudo-elements of a running transition take no pointer events: the page stays live. */
function passThrough(scope: Element | null) {
  const rule = '@layer ui.mechanics { ::view-transition { pointer-events: none; } }'
  const cleanups = [adopt(document, rule)]
  const root = scope?.getRootNode()
  if (root instanceof ShadowRoot) cleanups.push(adopt(root, rule))
  return () => {
    for (const fn of cleanups) fn()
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
  const { scope, scoped = true } = options
  const host = scoped && scope && isScopedHost(scope) && !brokenScopes.has(scope) ? scope : null
  if (reducedMotion()) return instant(update)
  if (!host && typeof document.startViewTransition !== 'function') return options.morph ? flip(update, ...options.morph) : instant(update)
  return begin(update, options, host)
}

/** Starts the transition on `host` (element-scoped) or, without one, on the document. */
function begin(update: Update, options: TransitionOptions, host: ScopedTransitionHost | null): TransitionResult {
  const { scope, types, morph: pair, className, forward, interruptible = false } = options
  const previous = deepActiveElement()
  const cleanups: Array<() => void> = []
  const cleanup = () => {
    for (const fn of cleanups.splice(0)) fn()
  }

  // A document transition's pseudo-elements inherit from the root: give them the scope's values.
  if (!host && scope && forward?.length) cleanups.push(forwardTokens(scope, forward))
  if (interruptible) cleanups.push(passThrough(host))

  let callback = update
  if (pair) {
    const [from, to] = pair
    const name = `${MORPH_PREFIX}${++sequence}`
    const unnameFrom = assignName(from, name, className)
    const first = from.getBoundingClientRect()
    // Runs at the end too, in case the update throws before the swap.
    cleanups.push(unnameFrom)
    callback = async () => {
      await update()
      const target = resolveTarget(to)
      if (!target || target === from) return
      unnameFrom()
      cleanups.push(assignName(target, name, className))
      const last = target.getBoundingClientRect()
      const root = target.getRootNode()
      if (first.width && last.width && (root instanceof Document || root instanceof ShadowRoot)) {
        cleanups.push(pinSnapshots(root, name, anchorCorner(first, last)))
      }
    }
  }

  /** The engine aborted the element-scoped transition before its update: a document one runs it. */
  let aborted = false
  let ran = false
  let fallback: TransitionResult | undefined
  let handOver: (result: TransitionResult) => void = noop
  const fallbackStarted = new Promise<TransitionResult>((resolve) => (handOver = resolve))

  const run = async () => {
    ran = true
    if (aborted && host) {
      cleanup()
      fallback = begin(update, options, null)
      handOver(fallback)
      await fallback.updateCallbackDone
      return
    }
    await callback()
    restoreFocus(previous)
  }

  const start = (argument: Update | StartViewTransitionOptions) =>
    host ? host.startViewTransition(argument) : document.startViewTransition(argument)

  let started: ViewTransition
  try {
    started = start(types?.length && supportsTypes() ? { update: run, types: [...types] } : run)
  } catch {
    cleanup()
    return instant(update)
  }

  // Registered first, so it runs before the update the aborted transition still schedules.
  started.ready.catch((error: unknown) => {
    if (!host || (error as DOMException | null)?.name !== 'InvalidStateError' || document.visibilityState !== 'visible') return
    brokenScopes.add(host)
    aborted = true
  })

  if (interruptible) {
    const controller = new AbortController()
    // A key finishes the transition: what it does should land on the page, not on snapshots.
    window.addEventListener('keydown', () => started.skipTransition(), { capture: true, signal: controller.signal })
    // The scoped snapshots cover the scope: a press there finishes the transition at once.
    if (host) host.addEventListener('pointerdown', () => started.skipTransition(), { capture: true, signal: controller.signal })
    cleanups.push(() => controller.abort())
  }

  const ready = host
    ? started.ready.catch(async (error: unknown) => {
        if (!aborted || ran) throw error
        return (await fallbackStarted).ready
      })
    : started.ready
  ready.catch(noop)
  const finished = started.finished.then(() => fallback?.finished).finally(cleanup)
  finished.catch(noop)
  return {
    updateCallbackDone: started.updateCallbackDone,
    ready,
    finished,
    skipTransition: () => {
      started.skipTransition()
      fallback?.skipTransition()
    },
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
