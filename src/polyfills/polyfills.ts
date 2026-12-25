// New platform APIs the library's markup uses, each with a test. A browser that has the API downloads
// nothing; another one gets a small file for that API alone. When all browsers have it, the line goes.
const { document, HTMLButtonElement: Button, HTMLDialogElement: Dialog, HTMLElement: Element } = globalThis

const needed: [missing: boolean, load: () => Promise<unknown>][] = document
  ? [
      [!('commandForElement' in Button.prototype), () => import('invokers-polyfill')],
      // @ts-expect-error: the package has no types
      [!('interestForElement' in Button.prototype), () => import('interestfor')],
      [!('focusgroup' in Element.prototype), () => import('@microsoft/focusgroup-polyfill/shadowless')],
      [!('closedBy' in Dialog.prototype), () => import('dialog-closedby-polyfill')],
    ]
  : []

/** Resolves when the APIs this browser was missing are in place. */
export const ready = Promise.all(needed.filter(([missing]) => missing).map(([, load]) => load()))
