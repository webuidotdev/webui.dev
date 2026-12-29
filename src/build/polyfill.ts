// New platform APIs the library's markup uses, each with a test. A browser that has the API downloads
// nothing; another one gets a small file for that API alone. When all browsers have it, the line goes.
// Every script of the library imports this one, so a part on its own works as the whole does.
const { document, HTMLButtonElement: Button, HTMLDialogElement: Dialog, HTMLElement: Element } = globalThis

/**
 * What the page needs once, however many copies of the library are on it. Every copy gets the value
 * that the first one made.
 */
export function shared<T>(name: string, make: () => T): T {
  const page = ((globalThis as { [key: symbol]: Map<string, unknown> })[Symbol.for('webui.dev')] ??= new Map())
  if (!page.has(name)) page.set(name, make())
  return page.get(name) as T
}

/** True in the first copy on the page, which is the one that listens. False on a server. */
export function first(name: string) {
  let mine = false
  if (document) shared(name, () => (mine = true))
  return mine
}

const needed: [missing: boolean, load: () => Promise<{ default(): void }>][] = document
  ? [
      [!('commandForElement' in Button.prototype), () => import('./polyfill/command.ts')],
      [!('interestForElement' in Button.prototype), () => import('./polyfill/interestfor.ts')],
      [!('focusGroup' in Element.prototype), () => import('./polyfill/focusgroup.ts')],
      [!globalThis.CSS?.supports('scroll-marker-group: after tabs'), () => import('./polyfill/scroll-marker.ts')],
      [!('closedBy' in Dialog.prototype), () => import('./polyfill/closedby.ts')],
    ]
  : []

/** Resolves when the APIs this browser was missing are in place. */
export const ready = shared('build/polyfill', () =>
  Promise.all(needed.filter(([missing]) => missing).map(async ([, load]) => (await load()).default())),
)
