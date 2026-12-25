// New platform APIs the library's markup uses, each with a test. A browser that has the API downloads
// nothing; another one gets a small file for that API alone. When all browsers have it, the line goes.
const { document, HTMLButtonElement: Button, HTMLDialogElement: Dialog, HTMLElement: Element } = globalThis

const needed: [missing: boolean, load: () => Promise<{ default(): void }>][] = document
  ? [
      [!('commandForElement' in Button.prototype), () => import('./polyfill/command.ts')],
      [!('interestForElement' in Button.prototype), () => import('./polyfill/interestfor.ts')],
      [!('focusGroup' in Element.prototype), () => import('./polyfill/focusgroup.ts')],
      [!('closedBy' in Dialog.prototype), () => import('./polyfill/closedby.ts')],
    ]
  : []

/** Resolves when the APIs this browser was missing are in place. */
export const ready = Promise.all(
  needed.filter(([missing]) => missing).map(async ([, load]) => (await load()).default()),
)
