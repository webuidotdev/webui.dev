// The reactivity behaviors use: Vue's @vue/reactivity, without Vue's renderer. No element renders a
// template, so the element class runs each behavior in an effect scope (define-element.ts) and
// this module supplies what @vue/reactivity leaves to a renderer: the `flush` timing of `watch`
// and `nextTick`. The semantics follow @vue/runtime-core: `pre` (the default) and `post`
// callbacks run in a microtask after the change, in the order they were queued, `pre` first;
// `sync` runs at once. A watch's first run (`immediate`, or a `watchEffect`) is synchronous.
// docs/decisions/engine.md has the measurements behind this.
/* oxlint-disable vue/prefer-import-from-vue -- the one place behaviors meet @vue/reactivity; importing it through 'vue' would bring the renderer back */
import {
  watch as baseWatch,
  type DebuggerOptions,
  type ReactiveMarker,
  type WatchCallback,
  type WatchEffect,
  type WatchHandle,
  type WatchOptions as BaseWatchOptions,
  type WatchSource,
} from '@vue/reactivity'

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

// What @vue/runtime-dom declares for apps: refs never unwrap DOM nodes or windows, so `ref(element)`
// stays a Ref<HTMLElement> instead of a deep structural copy of its type.
declare module '@vue/reactivity' {
  export interface RefUnwrapBailTypes {
    runtimeDOMBailTypes: Node | Window
  }
}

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

// The options and overloads below are @vue/runtime-core's, so callers keep their inferred types.
export interface WatchEffectOptions extends DebuggerOptions {
  flush?: 'pre' | 'post' | 'sync'
}

export interface WatchOptions<Immediate = boolean> extends WatchEffectOptions {
  immediate?: Immediate
  deep?: boolean | number
  once?: boolean
}

type MaybeUndefined<T, I> = I extends true ? T | undefined : T
type MapSources<T, Immediate> = {
  [K in keyof T]: T[K] extends WatchSource<infer V> ? MaybeUndefined<V, Immediate> : T[K] extends object ? MaybeUndefined<T[K], Immediate> : never
}
type MultiWatchSources = (WatchSource<unknown> | object)[]

function doWatch(source: Parameters<typeof baseWatch>[0], cb: WatchCallback | null, options: WatchOptions = {}): WatchHandle {
  const { flush, ...rest } = options
  // explicit: `call` is an option @vue/reactivity reads but doesn't declare (runtime-core sets it the same way)
  const scheduled = { ...rest, call } as BaseWatchOptions
  if (flush === 'post') scheduled.scheduler = queuePost
  else if (flush !== 'sync') scheduled.scheduler = (job: Job, isFirstRun: boolean) => (isFirstRun ? job() : queuePre(job))
  return baseWatch(source, cb, scheduled)
}

export function watch<T, Immediate extends Readonly<boolean> = false>(
  source: WatchSource<T>,
  cb: WatchCallback<T, MaybeUndefined<T, Immediate>>,
  options?: WatchOptions<Immediate>,
): WatchHandle
export function watch<T extends Readonly<MultiWatchSources>, Immediate extends Readonly<boolean> = false>(
  sources: readonly [...T] | T,
  cb: [T] extends [ReactiveMarker] ? WatchCallback<T, MaybeUndefined<T, Immediate>> : WatchCallback<MapSources<T, false>, MapSources<T, Immediate>>,
  options?: WatchOptions<Immediate>,
): WatchHandle
export function watch<T extends MultiWatchSources, Immediate extends Readonly<boolean> = false>(
  sources: [...T],
  cb: WatchCallback<MapSources<T, false>, MapSources<T, Immediate>>,
  options?: WatchOptions<Immediate>,
): WatchHandle
export function watch<T extends object, Immediate extends Readonly<boolean> = false>(
  source: T,
  cb: WatchCallback<T, MaybeUndefined<T, Immediate>>,
  options?: WatchOptions<Immediate>,
): WatchHandle
// explicit: the implementation signature behind the overloads
export function watch(source: any, cb: any, options?: WatchOptions): WatchHandle {
  return doWatch(source, cb, options)
}

export function watchEffect(effect: WatchEffect, options?: WatchEffectOptions): WatchHandle {
  return doWatch(effect, null, options)
}

export function watchPostEffect(effect: WatchEffect, options?: DebuggerOptions): WatchHandle {
  return doWatch(effect, null, { ...options, flush: 'post' })
}

export function watchSyncEffect(effect: WatchEffect, options?: DebuggerOptions): WatchHandle {
  return doWatch(effect, null, { ...options, flush: 'sync' })
}

/** Resolves once pending watcher callbacks have run, like Vue's `nextTick`. */
export function nextTick(): Promise<void>
export function nextTick<R>(fn: () => R): Promise<Awaited<R>>
export function nextTick(fn?: () => unknown) {
  const after = flushing ?? Promise.resolve()
  return fn ? after.then(fn) : after
}
