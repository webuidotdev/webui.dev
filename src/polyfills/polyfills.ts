// New platform APIs the library's markup uses, each with a test. A browser that has the API downloads
// nothing; another one gets a small file for that API alone. When all browsers have it, the line goes.
const { document, HTMLButtonElement: Button, HTMLDialogElement: Dialog, HTMLElement: Element } = globalThis

const needed: [missing: boolean, load: () => Promise<unknown>][] = document
  ? [
      [!('commandForElement' in Button.prototype), () => import('invokers-polyfill')],
      // @ts-expect-error: the package has no types
      [!('interestForElement' in Button.prototype), () => import('interestfor')],
      [!('focusGroup' in Element.prototype), focusgroup],
      [!('closedBy' in Dialog.prototype), () => import('dialog-closedby-polyfill')],
    ]
  : []

async function focusgroup() {
  const { polyfillBodyAndObserve } = await import('@microsoft/focusgroup-polyfill/shadowless')
  polyfillBodyAndObserve()
  // It counts only items it can see, so a menu is counted again when it opens.
  document.addEventListener(
    'toggle',
    ({ target, newState }) => {
      if (newState !== 'open') return
      for (const group of (target as HTMLElement).querySelectorAll('[focusgroup]'))
        group.setAttribute('focusgroup', group.getAttribute('focusgroup')!)
    },
    true,
  )
}

/** Resolves when the APIs this browser was missing are in place. */
export const ready = Promise.all(needed.filter(([missing]) => missing).map(([, load]) => load()))
