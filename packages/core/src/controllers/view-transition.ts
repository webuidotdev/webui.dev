import { getCurrentScope, onScopeDispose, shallowRef } from '../reactivity'
import { transition, type TransitionOptions, type TransitionResult } from '../modules/transitions'

export type { MorphTarget, TransitionOptions, TransitionResult } from '../modules/transitions'

/**
 * View transitions for element behavior: element-scoped → document → instant.
 * Skips the animation under reduced motion, restores focus the update dropped, and skips
 * a running transition when the owning scope is disposed.
 */
export function useViewTransition() {
  const running = shallowRef(false)
  let current: TransitionResult | undefined

  function run(update: () => unknown, options: TransitionOptions = {}) {
    const result = transition(update, options)
    current = result
    running.value = true
    const settle = () => {
      if (current !== result) return
      current = undefined
      running.value = false
    }
    result.finished.then(settle, settle)
    return result
  }

  if (getCurrentScope()) onScopeDispose(() => current?.skipTransition())

  return { run, running }
}
