/** `polite` waits for a pause in speech; `assertive` interrupts, for urgent messages only. */
export type Politeness = 'polite' | 'assertive'

interface Regions {
  root: HTMLElement
  polite: HTMLElement
  assertive: HTMLElement
  timers: Map<HTMLElement, number>
}

const perDocument = new WeakMap<Document, Regions>()
/** Time between clearing a region and writing the message, so a repeated message is spoken again. */
const WRITE_DELAY = 100
/** A region that just moved needs longer before assistive technology notices changes in it. */
const MOVED_DELAY = 300
/** Messages are removed again, so reading the page later does not find stale announcements. */
const CLEAR_AFTER = 7000

/**
 * Announces messages to screen readers through one stable pair of live regions per document.
 *
 * - The regions are created on first use (not on first message, which assistive technology could miss),
 *   start empty, and stay: a visually hidden `role="status"` region and a separate `role="alert"` one.
 * - `announce` clears the region, then writes the message shortly after, so repeating a message is
 *   spoken again; a burst of messages speaks only the last one.
 * - Content outside a modal dialog is inert and never announced, so while focus is inside a modal
 *   `<dialog>`, the regions move into it (they are nodes the controller owns) and back out afterwards.
 */
export function useLiveRegion(options: { document?: Document } = {}) {
  const doc = options.document ?? (typeof document === 'undefined' ? undefined : document)
  if (doc?.body) regionsFor(doc)

  const announce = (message: string, politeness: Politeness = 'polite') => {
    if (!doc?.body) return
    const regions = regionsFor(doc)
    const moved = place(regions, doc)
    const region = politeness === 'assertive' ? regions.assertive : regions.polite
    region.textContent = ''
    window.clearTimeout(regions.timers.get(region))
    regions.timers.set(
      region,
      window.setTimeout(
        () => {
          region.textContent = message
          regions.timers.set(
            region,
            window.setTimeout(() => (region.textContent = ''), CLEAR_AFTER),
          )
        },
        moved ? MOVED_DELAY : WRITE_DELAY,
      ),
    )
  }

  const clear = () => {
    const regions = doc && perDocument.get(doc)
    if (!regions) return
    for (const region of [regions.polite, regions.assertive]) {
      window.clearTimeout(regions.timers.get(region))
      region.textContent = ''
    }
  }

  return { announce, clear }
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
  regions = { root, polite, assertive, timers: new Map() }
  perDocument.set(doc, regions)
  return regions
}

/** Keeps the regions where they can be heard: inside the modal dialog that has focus, else the body. */
function place(regions: Regions, doc: Document) {
  const modal = doc.activeElement?.closest('dialog:modal')
  const parent = modal ?? doc.body
  if (regions.root.parentNode === parent && regions.root.isConnected) return false
  parent.append(regions.root)
  return true
}
