// Signals in the shape TC39 proposes, small enough to drop the day browsers ship `Signal`.
interface Reader {
  sources: Set<Set<Reader>>
  changed(): void
}

let reader: Reader | undefined
let writes = 0
const queue = new Set<() => void>()

const track = (readers: Set<Reader>) => {
  if (!reader) return
  readers.add(reader)
  reader.sources.add(readers)
}

const forget = (node: Reader) => {
  for (const readers of node.sources) readers.delete(node)
  node.sources.clear()
}

function read<T>(node: Reader | undefined, fn: () => T) {
  const outer = reader
  reader = node
  try {
    return fn()
  } finally {
    reader = outer
  }
}

class State<T> {
  #readers = new Set<Reader>()
  #value: T
  constructor(value: T) {
    this.#value = value
  }
  get() {
    track(this.#readers)
    return this.#value
  }
  set(value: T) {
    if (Object.is(value, this.#value)) return
    this.#value = value
    writes++
    for (const node of this.#readers) node.changed()
    if (--writes) return
    for (const run of queue) {
      queue.delete(run)
      run()
    }
  }
}

class Computed<T> implements Reader {
  sources = new Set<Set<Reader>>()
  #readers = new Set<Reader>()
  #fn: () => T
  #cache: { value: T } | undefined
  constructor(fn: () => T) {
    this.#fn = fn
  }
  get() {
    track(this.#readers)
    if (!this.#cache) {
      forget(this)
      this.#cache = { value: read(this, this.#fn) }
    }
    return this.#cache.value
  }
  changed() {
    if (!this.#cache) return
    this.#cache = undefined
    for (const node of this.#readers) node.changed()
  }
}

export const Signal = { State, Computed, subtle: { untrack: <T>(fn: () => T) => read(undefined, fn) } }

/**
 * Runs `fn` now, and again after any signal it read changes, until `signal` aborts.
 * A function it returns runs before the next run and at the end.
 */
export function effect(fn: () => void | (() => void), signal?: AbortSignal) {
  let cleanup: void | (() => void)
  const node: Reader = { sources: new Set(), changed: () => queue.add(run) }
  function run() {
    if (signal?.aborted) return
    cleanup?.()
    forget(node)
    cleanup = read(node, fn)
  }
  run()
  signal?.addEventListener('abort', () => {
    forget(node)
    queue.delete(run)
    cleanup?.()
  })
}
