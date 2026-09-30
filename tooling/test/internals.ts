// Reads what an element exposes through ElementInternals: its default role, ARIA properties and
// custom states. No DOM API returns another element's internals, so this module keeps each one
// as it is attached. Import it before the elements under test are created (a static import at
// the top of the test file does that), from any test that asserts on host semantics:
//
//   import { ariaOf, internalsOf, roleOf, labelOf, statesOf } from '@ui/test/internals'
//
//   expect(roleOf(region)).toBe('region')
//   expect(labelOf(region)).toBe('Notifications')
//   expect(statesOf(region)).toContain('empty')
//   expect(ariaOf(carousel)).toMatchObject({ role: 'region', ariaRoleDescription: 'carousel' })
//
// The role and properties are the element's defaults: attributes the author sets on the host
// (`role`, `aria-label`) still win for assistive technology, so check the accessible name with
// `toHaveAccessibleName` when that is the point of the test.
const recorded = new WeakMap<Element, ElementInternals>()

const attach = HTMLElement.prototype.attachInternals
if (typeof attach === 'function' && !Reflect.get(attach, 'recorded')) {
  const recording = function attachInternals(this: HTMLElement) {
    const internals = attach.call(this)
    recorded.set(this, internals)
    return internals
  }
  Object.defineProperty(recording, 'recorded', { value: true })
  HTMLElement.prototype.attachInternals = recording
}

/** The element's ElementInternals. Throws when none was attached since this module loaded. */
export function internalsOf(element: Element) {
  const internals = recorded.get(element)
  if (!internals) {
    throw new Error(
      `No ElementInternals recorded for <${element.localName}>: it has none, or it was created before @ui/test/internals loaded (import it at the top of the test file).`,
    )
  }
  return internals
}

/** The default role (`internals.role`), or null. */
export function roleOf(element: Element) {
  return internalsOf(element).role
}

/** The default accessible name (`internals.ariaLabel`), or null. */
export function labelOf(element: Element) {
  return internalsOf(element).ariaLabel
}

/** The custom states the element is in, sorted (what `:state(name)` matches). */
export function statesOf(element: Element) {
  return [...internalsOf(element).states].toSorted()
}

/** True when the element is in custom state `name`. */
export function hasState(element: Element, name: string) {
  return internalsOf(element).states.has(name)
}

// ElementInternals' ARIA properties, as the engine implements them (ARIA reflection).
const ARIA_KEYS = typeof ElementInternals === 'undefined' ? [] : Object.keys(Object.getOwnPropertyDescriptors(ElementInternals.prototype)).filter((key) => key === 'role' || key.startsWith('aria'))

/** Every ARIA default that is set (`role`, `ariaLabel`, `ariaLive`, …): a snapshot for `toMatchObject`. */
export function ariaOf(element: Element) {
  const internals = internalsOf(element)
  const values: Record<string, string> = {} // explicit: filled key by key
  for (const key of ARIA_KEYS) {
    const value: unknown = Reflect.get(internals, key) // explicit: Reflect.get returns any
    if (typeof value === 'string') values[key] = value
  }
  return values
}
