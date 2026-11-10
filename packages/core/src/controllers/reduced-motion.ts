import { getCurrentScope, onScopeDispose, shallowRef } from '../reactivity'
const QUERY = '(prefers-reduced-motion: reduce)'

/** True when the user asks for reduced motion. Read at call time, so it follows live changes. */
export function prefersReducedMotion() {
  return typeof matchMedia === 'function' && matchMedia(QUERY).matches
}

/**
 * `prefers-reduced-motion: reduce` as a ref. Reduced motion means gentler, not none:
 * callers swap movement for crossfades or instant changes, and keep feedback.
 */
export function useReducedMotion() {
  const reduced = shallowRef(prefersReducedMotion())
  if (typeof matchMedia !== 'function') return reduced
  const query = matchMedia(QUERY)
  const update = () => {
    reduced.value = query.matches
  }
  query.addEventListener('change', update)
  if (getCurrentScope()) onScopeDispose(() => query.removeEventListener('change', update))
  return reduced
}
