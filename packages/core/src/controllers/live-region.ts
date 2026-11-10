import { stackingOrder } from './layers'

/** `polite` waits for a pause in speech; `assertive` interrupts, for urgent messages only. */
export type Politeness = 'polite' | 'assertive'

export interface LiveRegionOptions {
  document?: Document
  /**
   * How a burst (messages within the write delay of each other) is spoken. Default: only its last
   * message. `true` joins them, in order, into one announcement (separated by a space); a string
   * is the separator.
   */
  join?: boolean | string
}

/** Messages waiting for their region's write, and the promises they settle. */
interface Pending {
  messages: string[]
  done: (() => void)[]
}

interface Regions {
  root: HTMLElement
  polite: HTMLElement
  assertive: HTMLElement
  timers: Map<HTMLElement, number>
  pending: Map<HTMLElement, Pending>
}

const perDocument = new WeakMap<Document, Regions>()

/** Bursts waiting for `ariaNotify()`, per document and politeness. */
interface Notices {
  timers: Map<Politeness, number>
  pending: Map<Politeness, Pending>
}
const noticesPerDocument = new WeakMap<Document, Notices>()

type Notifying = Element & { ariaNotify(message: string, options?: { priority?: 'normal' | 'high' }): void }
/** `ariaNotify()` speaks without a live region in the DOM (newly available, 2026-09). */
const canNotify = () => typeof Element !== 'undefined' && 'ariaNotify' in Element.prototype
/** Time between clearing a region and writing the message, so a repeated message is spoken again. */
const WRITE_DELAY = 100
/** A region that just moved needs longer before assistive technology notices changes in it. */
const MOVED_DELAY = 300
/** Messages are removed again, so reading the page later does not find stale announcements. */
const CLEAR_AFTER = 7000

/**
 * Announces messages to screen readers: with `ariaNotify()` where the browser has it, else
 * through one stable pair of live regions per document.
 *
 * - `ariaNotify()` is called on the focused element, or on the topmost modal dialog when nothing
 *   inside the page holds focus, so the notice never comes from inert content. `assertive` maps to
 *   the `high` priority.
 * - The regions are created on first use (not on first message, which assistive technology could miss),
 *   start empty, and stay: a visually hidden `role="status"` region and a separate `role="alert"` one.
 * - `announce` clears the region, then writes the message shortly after, so repeating a message is
 *   spoken again; a burst of messages speaks only the last one.
 * - Content outside a modal dialog is inert and never announced, so while a modal `<dialog>` is
 *   open, the regions move into the topmost one, wherever focus is (they are nodes the controller
 *   owns), and back out afterwards. A region that just moved waits longer before it speaks.
 * - `announce` returns a promise that settles once the message is written (or dropped by a later
 *   burst, or `clear()`), so callers can line their own batching up with the region; `delay()` says
 *   how long a message announced now waits.
 */
export function useLiveRegion(options: LiveRegionOptions = {}) {
  const doc = options.document ?? (typeof document === 'undefined' ? undefined : document)
  if (doc?.body && !canNotify()) regionsFor(doc)
  const separator = options.join === true ? ' ' : typeof options.join === 'string' ? options.join : null

  const announce = (message: string, politeness: Politeness = 'polite') =>
    new Promise<void>((resolve) => {
      if (!doc?.body) return resolve()
      if (canNotify()) return notifyLater(doc, message, politeness, separator, resolve)
      const regions = regionsFor(doc)
      const moved = place(regions, doc)
      const region = politeness === 'assertive' ? regions.assertive : regions.polite
      let pending = regions.pending.get(region)
      if (!pending) regions.pending.set(region, (pending = { messages: [], done: [] }))
      // Only this caller's mode decides how its message joins the burst.
      if (separator === null) pending.messages = [message]
      else pending.messages.push(message)
      pending.done.push(resolve)
      region.textContent = ''
      window.clearTimeout(regions.timers.get(region))
      regions.timers.set(
        region,
        window.setTimeout(
          () => {
            const batch = regions.pending.get(region)
            regions.pending.delete(region)
            region.textContent = batch ? batch.messages.join(separator ?? ' ') : message
            for (const done of batch?.done ?? []) done()
            regions.timers.set(
              region,
              window.setTimeout(() => (region.textContent = ''), CLEAR_AFTER),
            )
          },
          moved ? MOVED_DELAY : WRITE_DELAY,
        ),
      )
    })

  const clear = () => {
    const notices = doc && noticesPerDocument.get(doc)
    if (notices) {
      for (const [politeness, timer] of notices.timers) {
        window.clearTimeout(timer)
        for (const done of notices.pending.get(politeness)?.done ?? []) done()
      }
      notices.timers.clear()
      notices.pending.clear()
    }
    const regions = doc && perDocument.get(doc)
    if (!regions) return
    for (const region of [regions.polite, regions.assertive]) {
      window.clearTimeout(regions.timers.get(region))
      region.textContent = ''
      for (const done of regions.pending.get(region)?.done ?? []) done()
      regions.pending.delete(region)
    }
  }

  /** Milliseconds until a message announced now is written: longer when the region has to move into or out of a modal. */
  const delay = () => {
    if (!doc?.body) return 0
    if (canNotify()) return WRITE_DELAY
    const regions = regionsFor(doc)
    return regions.root.parentNode === hostOf(doc) && regions.root.isConnected ? WRITE_DELAY : MOVED_DELAY
  }

  return { announce, clear, delay }
}

/** Coalesces a burst like the regions do, then speaks it through `ariaNotify()`. */
function notifyLater(doc: Document, message: string, politeness: Politeness, separator: string | null, resolve: () => void) {
  let notices = noticesPerDocument.get(doc)
  if (!notices) noticesPerDocument.set(doc, (notices = { timers: new Map(), pending: new Map() }))
  let pending = notices.pending.get(politeness)
  if (!pending) notices.pending.set(politeness, (pending = { messages: [], done: [] }))
  if (separator === null) pending.messages = [message]
  else pending.messages.push(message)
  pending.done.push(resolve)
  const { timers } = notices
  window.clearTimeout(timers.get(politeness))
  timers.set(
    politeness,
    window.setTimeout(() => {
      const batch = notices.pending.get(politeness)
      notices.pending.delete(politeness)
      timers.delete(politeness)
      const focused = doc.activeElement
      const source = (focused && focused !== doc.body ? focused : hostOf(doc)) as Notifying
      source.ariaNotify(batch ? batch.messages.join(separator ?? ' ') : message, { priority: politeness === 'assertive' ? 'high' : 'normal' })
      for (const done of batch?.done ?? []) done()
    }, WRITE_DELAY),
  )
}

function regionsFor(doc: Document) {
  let regions = perDocument.get(doc)
  if (regions) return regions
  const root = doc.createElement('div')
  // Visually hidden but still in the accessibility tree. CSSOM writes on a node we own, so CSP-safe.
  Object.assign(root.style, {
    position: 'absolute',
    width: '1px',
    height: '1px',
    margin: '-1px',
    padding: '0',
    border: '0',
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
  })
  const polite = doc.createElement('div')
  polite.setAttribute('role', 'status')
  polite.setAttribute('aria-live', 'polite')
  polite.setAttribute('aria-atomic', 'true')
  // `alert` implies assertive and atomic; adding aria-live="assertive" makes some readers speak twice.
  const assertive = doc.createElement('div')
  assertive.setAttribute('role', 'alert')
  root.append(polite, assertive)
  doc.body.append(root)
  regions = { root, polite, assertive, timers: new Map(), pending: new Map() }
  perDocument.set(doc, regions)
  return regions
}

/**
 * Where the regions can be heard: the topmost open modal dialog (everything outside it is inert),
 * else the body. The top layer's opening order decides between several; when it isn't known, the
 * one holding focus, then the last in document order.
 */
function hostOf(doc: Document): Element {
  const modals = [...doc.querySelectorAll('dialog')].filter((dialog) => {
    try {
      return dialog.matches(':modal')
    } catch {
      return false
    }
  })
  if (!modals.length) return doc.body
  const focused = doc.activeElement?.closest('dialog') ?? null
  let top = modals.at(-1)!
  let best = stackingOrder(top)
  for (const dialog of modals) {
    const rank = stackingOrder(dialog)
    if (rank > best || (rank === best && dialog === focused)) {
      best = rank
      top = dialog
    }
  }
  return top
}

/** Keeps the regions where they can be heard. Returns whether they moved. */
function place(regions: Regions, doc: Document) {
  const parent = hostOf(doc)
  if (regions.root.parentNode === parent && regions.root.isConnected) return false
  parent.append(regions.root)
  return true
}
