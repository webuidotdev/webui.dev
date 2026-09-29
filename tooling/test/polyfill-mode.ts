// Polyfill mode (setup file of the `polyfill` test projects).
//
// Removes the native APIs we polyfill or work around, then loads `webui.dev/polyfills`
// (@ui/core/polyfills), so the polyfills and every fallback path run on current engines.
// It runs before each test file, ahead of any element code.
//
// Limits: deleting an IDL attribute hides the API from feature detection but doesn't remove
// native behavior (a `closedby` attribute still works natively, native events still fire).
// Native interest events are cancelled below, as the interestfor polyfill itself does; the
// invokers polyfill cancels native command events on its own. Releases still need the
// legacy-engine job and real older devices (docs/plan.md §3.8).

/** Labels of the APIs this setup removed, for tests that assert on the fallback path. */
export const removed: string[] = []

function remove(owner: object | undefined, key: string, label = key) {
  if (!owner || !Object.hasOwn(owner, key)) return
  if (Reflect.deleteProperty(owner, key) && !(key in owner)) removed.push(label)
}

const prototypes = (...constructors: ({ prototype: object } | undefined)[]) =>
  constructors.flatMap((constructor) => (constructor ? [constructor.prototype] : []))

// Invoker commands → invokers-polyfill (loaded when `commandForElement` is missing).
remove(HTMLButtonElement.prototype, 'command', 'HTMLButtonElement.command')
remove(HTMLButtonElement.prototype, 'commandForElement', 'HTMLButtonElement.commandForElement')
remove(globalThis, 'CommandEvent')

// Interest invokers → interestfor.
for (const prototype of prototypes(HTMLButtonElement, HTMLAnchorElement, HTMLAreaElement, globalThis.SVGAElement)) {
  remove(prototype, 'interestForElement', `${prototype.constructor.name}.interestForElement`)
}
if (removed.some((label) => label.endsWith('.interestForElement'))) {
  remove(globalThis, 'InterestEvent')
  const cancelNative = (event: Event) => {
    if (!event.isTrusted) return
    event.preventDefault()
    event.stopImmediatePropagation()
  }
  for (const type of ['interest', 'loseinterest']) window.addEventListener(type, cancelNative, { capture: true })
}

// <dialog closedby> → dialog-closedby-polyfill.
remove(HTMLDialogElement.prototype, 'closedBy', 'HTMLDialogElement.closedBy')

// CloseWatcher → keydown fallback in useDismiss.
remove(globalThis, 'CloseWatcher')

// moveBefore() → insertBefore fallback (state-preserving moves).
for (const prototype of prototypes(Element, Document, DocumentFragment)) {
  remove(prototype, 'moveBefore', `${prototype.constructor.name}.moveBefore`)
}

// Element-scoped view transitions → document transitions → instant.
remove(Element.prototype, 'startViewTransition', 'Element.startViewTransition')

// Scroll snap events → IntersectionObserver fallback in useSnapEngine.
for (const prototype of prototypes(HTMLElement, SVGElement, Document, Window)) {
  for (const key of ['onscrollsnapchange', 'onscrollsnapchanging']) remove(prototype, key, `${prototype.constructor.name}.${key}`)
}
for (const key of ['onscrollsnapchange', 'onscrollsnapchanging']) remove(window, key, `window.${key}`)

// VirtualKeyboard API → visualViewport fallback in useKeyboardInset.
remove(Navigator.prototype, 'virtualKeyboard', 'navigator.virtualKeyboard')

// Load the conditional polyfills the way pages do, and wait for any readiness promise they export.
const polyfills: Record<string, unknown> = await import('@ui/core/polyfills')
for (const value of Object.values(polyfills)) {
  if (value instanceof Promise) await value
}

// Every removed API must now come from its polyfill. Deleting an IDL attribute leaves the native
// behavior in place, so a polyfill that silently didn't install would let the tests pass on
// native behavior instead of the fallback they are meant to cover.
const polyfilled = {
  'invoker commands': !removed.includes('HTMLButtonElement.commandForElement') || 'commandForElement' in HTMLButtonElement.prototype,
  'interest invokers':
    !removed.some((label) => label.endsWith('.interestForElement')) ||
    (globalThis as { interestForPolyfillInstalled?: boolean }).interestForPolyfillInstalled === true, // explicit: set by the polyfill
  '<dialog closedby>': !removed.includes('HTMLDialogElement.closedBy') || 'closedBy' in HTMLDialogElement.prototype,
  CloseWatcher: !removed.includes('CloseWatcher') || 'CloseWatcher' in globalThis,
}
const uninstalled = Object.entries(polyfilled).filter(([, installed]) => !installed).map(([name]) => name)
if (uninstalled.length) throw new Error(`Polyfill mode: no polyfill installed for ${uninstalled.join(', ')} (see @ui/core/polyfills).`)
