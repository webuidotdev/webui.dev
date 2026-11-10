// Scheduling: break long work into pieces so input and rendering get a turn (Interaction to Next
// Paint). A task longer than 50 ms delays whatever the person does next.
//
//   import { eachInChunks, yieldToMain } from 'webui.dev/scheduling'
//   await eachInChunks(rows, (row) => render(row))
//
// scheduler.yield() resumes the work ahead of other queued tasks (Chromium, Firefox); elsewhere a
// zero-delay timer yields instead, and the work resumes behind them.

const LONG_TASK = 50

/** Yields to the browser once: pending input and rendering run, then the caller continues. */
export function yieldToMain(): Promise<void> {
  const scheduler = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler
  if (typeof scheduler?.yield === 'function') return scheduler.yield()
  return new Promise((resolve) => setTimeout(resolve, 0))
}

/**
 * Runs `work` for every item, yielding whenever a piece has run for `budget` ms (50 by default:
 * the threshold of a long task). Resolves when every item is done, or stops early when `signal`
 * aborts (it then rejects with the signal's reason).
 */
export async function eachInChunks<T>(
  items: Iterable<T>,
  work: (item: T, index: number) => void,
  { budget = LONG_TASK, signal }: { budget?: number; signal?: AbortSignal } = {},
): Promise<void> {
  let deadline = performance.now() + budget
  let index = 0
  for (const item of items) {
    signal?.throwIfAborted()
    work(item, index++)
    if (performance.now() >= deadline) {
      await yieldToMain()
      deadline = performance.now() + budget
    }
  }
}
