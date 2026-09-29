import { nextTick, onScopeDispose, readonly, ref, toValue, watch, type MaybeRefOrGetter } from 'vue'

/** Where an element is in its enter/exit lifecycle. */
export type PresenceState = 'closed' | 'starting' | 'open' | 'ending'

export interface PresenceOptions {
  /** Toggles the `starting` / `ending` host states, usually `(name, on) => state(name, on)`. */
  onState?: (name: 'starting' | 'ending', on: boolean) => void
}

/**
 * Keeps an element present while it animates in and out.
 *
 * - **Enter:** `starting` is on for exactly one rendered frame, then removed, so skins can write
 *   `:state(starting)` rules that behave like `@starting-style` (also for content that never had
 *   `display: none`). Nothing animates on first paint: an element that is open at setup starts `open`.
 * - **Exit:** `ending` turns on, then the controller waits for `el.getAnimations({ subtree: true })` to
 *   settle (CSS transitions, CSS animations and Motion's WAAPI animations alike) before `present` turns
 *   false. With no running animation there is no wait. Infinite and paused animations are ignored.
 * - **Interruptible:** reopening during an exit keeps the element rendered and drops `ending`, so CSS
 *   transitions retarget from where they are; closing during `starting` goes straight to `ending`.
 *
 * @returns `present` (render or keep rendered) and `state`.
 */
export function usePresence(
  el: MaybeRefOrGetter<Element | null | undefined>,
  open: MaybeRefOrGetter<boolean>,
  options: PresenceOptions = {},
) {
  const initiallyOpen = toValue(open)
  const present = ref(initiallyOpen)
  // explicit: the state widens beyond its initial value
  const state = ref<PresenceState>(initiallyOpen ? 'open' : 'closed')
  // Every transition bumps the run, so async work from an interrupted transition bails out.
  let run = 0
  let frame = 0

  const enterState = (next: PresenceState) => {
    const previous = state.value
    if (previous === next) return
    if (previous === 'starting' || previous === 'ending') options.onState?.(previous, false)
    state.value = next
    if (next === 'starting' || next === 'ending') options.onState?.(next, true)
  }

  const enter = () => {
    const id = ++run
    cancelAnimationFrame(frame)
    present.value = true
    // Still rendered from the exit: transitions retarget, no starting frame needed.
    if (state.value === 'ending') return enterState('open')
    enterState('starting')
    // The first frame renders the starting styles, the second removes them so transitions run.
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (id === run) enterState('open')
      })
    })
  }

  const exit = async () => {
    const id = ++run
    cancelAnimationFrame(frame)
    enterState('ending')
    // Let every state change of this update land (the element may drop `open` in a later watcher).
    await nextTick()
    if (id !== run) return
    const animations = runningAnimations(toValue(el))
    if (animations.length) {
      await Promise.allSettled(animations.map((animation) => animation.finished))
      if (id !== run) return
    }
    enterState('closed')
    present.value = false
  }

  watch(
    () => toValue(open),
    (isOpen) => void (isOpen ? enter() : exit()),
  )

  onScopeDispose(() => {
    run++
    cancelAnimationFrame(frame)
    // A later mount must not inherit a half-finished transition.
    if (state.value === 'starting' || state.value === 'ending') options.onState?.(state.value, false)
  }, true)

  return { present: readonly(present), state: readonly(state) }
}

/** Animations that will finish on their own: `getAnimations()` flushes styles, so new transitions are included. */
function runningAnimations(el: Element | null | undefined) {
  if (!el?.isConnected) return []
  return el.getAnimations({ subtree: true }).filter((animation) => {
    if (animation.playState === 'paused' || animation.playState === 'idle') return false
    return Number.isFinite(animation.effect?.getComputedTiming().endTime ?? Infinity)
  })
}
