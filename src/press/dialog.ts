import { first } from '../build/polyfill.ts'

/** The first heading names a dialog and a sheet, unless the author did. An alert says its first paragraph, too. */
export function nameByHeading(layer: HTMLElement, named: Element | ElementInternals = layer) {
  const heading = layer.querySelector('h1, h2, h3, h4')
  const message = layer.matches('[role="alertdialog"]:not([aria-describedby])') && layer.querySelector('p')
  if (message) layer.ariaDescribedByElements = [message]
  // Our own link shows up as an empty attribute.
  if (!heading || layer.matches('[aria-label], [aria-labelledby]:not([aria-labelledby=""])')) return
  named.ariaLabelledByElements = [heading]
}

// The browser does the rest. Where one can't open or close it from HTML yet, a polyfill does.
if (first('press/dialog'))
  document.addEventListener(
    'beforetoggle',
    ({ target }) => target instanceof HTMLDialogElement && nameByHeading(target),
    true,
  )
