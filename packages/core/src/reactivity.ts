// The reactivity behaviors use: Vue's @vue/reactivity, without Vue's renderer. No element renders a
// template, so the element class runs each behavior in an effect scope (define-element.ts) and
// this module supplies what @vue/reactivity leaves to a renderer: the `flush` timing of `watch`
// and `nextTick`. The semantics follow @vue/runtime-core: `pre` (the default) and `post`
// callbacks run in a microtask after the change, in the order they were queued, `pre` first;
// `sync` runs at once. A watch's first run (`immediate`, or a `watchEffect`) is synchronous.
// docs/decisions/engine.md has the measurements behind this.
/* oxlint-disable vue/prefer-import-from-vue -- the one place behaviors meet @vue/reactivity; importing it through 'vue' would bring the renderer back */
import { watch as baseWatch, type WatchOptions as BaseWatchOptions } from '@vue/reactivity'
import type { watch as vueWatch, watchEffect as vueWatchEffect, watchPostEffect as vueWatchPostEffect, watchSyncEffect as vueWatchSyncEffect } from 'vue'

export {
  computed,
  customRef,
  effectScope,
  getCurrentScope,
  isProxy,
  isReactive,
  isReadonly,
  isRef,
  markRaw,
  onScopeDispose,
  onWatcherCleanup,
  reactive,
  readonly,
  ref,
  shallowReactive,
  shallowReadonly,
  shallowRef,
  toRaw,
  toRef,
  toRefs,
  toValue,
  triggerRef,
  unref,
} from '@vue/reactivity'
export type {
  ComputedRef,
  EffectScope,
  MaybeRef,
  MaybeRefOrGetter,
  Ref,
  ShallowRef,
  WatchHandle,
  WatchSource,
  WatchStopHandle,
  WritableComputedRef,
} from '@vue/reactivity'

type Job = () => void

/** How many times one job may run in one flush before it is treated as an endless loop (Vue's limit). */
const RECURSION_LIMIT = 100

const pre = new Set<Job>()
const post = new Set<Job>()
let flushing: Promise<void> | undefined

function schedule() {
  flushing ??= Promise.resolve().then(flush)
}

function run(queue: Set<Job>, counts: Map<Job, number>) {
  // A Set iterates entries added during iteration, so a job queued by another job runs in this flush.
  for (const job of queue) {
    queue.delete(job)
    const count = (counts.get(job) ?? 0) + 1
    counts.set(job, count)
    if (count > RECURSION_LIMIT) {
      console.error('[ui] a watcher kept triggering itself; it was stopped for this tick.')
      continue
    }
    job()
  }
}

function flush() {
  const counts = new Map<Job, number>()
  try {
    while (pre.size || post.size) {
      run(pre, counts)
      run(post, counts)
    }
  } finally {
    flushing = undefined
    if (pre.size || post.size) schedule()
  }
}

function queuePre(job: Job) {
  pre.add(job)
  schedule()
}

function queuePost(job: Job) {
  post.add(job)
  schedule()
}

type Fn = (...args: unknown[]) => unknown

/**
 * Calls a watcher's getter, callback or cleanups (an array), reporting errors instead of breaking
 * the flush, as runtime-core does. The getter's return value passes through.
 */
function call(fn: Fn | Fn[], _type: unknown, args?: unknown[]): unknown {
  if (!Array.isArray(fn)) return callOne(fn, args)
  for (const each of fn) callOne(each, args)
  return undefined
}

function callOne(fn: Fn, args?: unknown[]): unknown {
  try {
    const result = args ? fn(...args) : fn()
    if (result instanceof Promise) result.catch((error: unknown) => console.error('[ui] watcher callback failed', error))
    return result
  } catch (error) {
    console.error('[ui] watcher callback failed', error)
    return undefined
  }
}

interface WatchOptions extends BaseWatchOptions {
  flush?: 'pre' | 'post' | 'sync'
}

function doWatch(source: Parameters<typeof baseWatch>[0], cb: Parameters<typeof baseWatch>[1], options: WatchOptions = {}) {
  const { flush, ...rest } = options
  // explicit: `call` is an option @vue/reactivity reads but doesn't declare (runtime-core sets it the same way)
  const scheduled = { ...rest, call } as BaseWatchOptions
  if (flush === 'post') scheduled.scheduler = queuePost
  else if (flush !== 'sync') scheduled.scheduler = (job: Job, isFirstRun: boolean) => (isFirstRun ? job() : queuePre(job))
  return baseWatch(source, cb, scheduled)
}

// explicit: the overloads (sources, arrays, `immediate` typing) are Vue's; the runtime is ours
export const watch = ((source: never, cb: never, options?: WatchOptions) => doWatch(source, cb, options)) as typeof vueWatch
// explicit: Vue's types, our runtime
export const watchEffect = ((effect: never, options?: Omit<WatchOptions, 'immediate' | 'deep' | 'once'>) =>
  doWatch(effect, null, options)) as typeof vueWatchEffect
// explicit: Vue's types, our runtime
export const watchPostEffect = ((effect: never) => doWatch(effect, null, { flush: 'post' })) as typeof vueWatchPostEffect
// explicit: Vue's types, our runtime
export const watchSyncEffect = ((effect: never) => doWatch(effect, null, { flush: 'sync' })) as typeof vueWatchSyncEffect

/** Resolves once pending watcher callbacks have run, like Vue's `nextTick`. */
export function nextTick(): Promise<void>
export function nextTick<R>(fn: () => R): Promise<Awaited<R>>
export function nextTick(fn?: () => unknown) {
  const after = flushing ?? Promise.resolve()
  return fn ? after.then(fn) : after
}
