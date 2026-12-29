import { either } from './attribute.ts'
import { first } from './polyfill.ts'

/**
 * Says in the console which words on the page don't go together. HTML has no way to forbid that, and
 * one of the two wins without a sign. It is for development: nothing in the library imports it.
 */
const clashes: [where: string, what: string][] = [
  ['.solid.soft, .solid.plain, .soft.plain', 'has two looks. Keep one of solid, soft and plain.'],
  ['.card.sunken.soft', 'is both sunken and soft. Keep one.'],
  ['.reel.tabs:is(.dots, .arrows)', 'has tabs, which stand alone. Leave out dots and arrows.'],
  ['.drawer.start.end', 'comes from two sides. Keep start or end.'],
  [`${either('confirm')}:not(button, input)`, 'can not be pressed. confirm belongs on a button.'],
  [
    `:is([confirm], [data-confirm]):not(${['', 'hold', 'twice', 'true'].map((value) => `[confirm='${value}'], [data-confirm='${value}']`).join()})`,
    'has a value that is not ours. confirm is hold or twice.',
  ],
  [`form${either('undo')} ${either('confirm')}`, 'asks two times. Keep confirm on the button or undo on the form.'],
  [`${either('autosubmit')}:not([maxlength])`, 'has no maxlength, so it is never full and never sent.'],
  [`${either('all')}:not([type='checkbox'])`, 'is no checkbox. all belongs on the box that turns on the others.'],
  ['.panes > hr:not([tabindex])', 'can not be moved. Give the border tabindex="0" and an aria-label.'],
  ['[role="feed"] > :not(article)', 'is not an <article>, so a screen reader skips it. Put it after the feed.'],
  [`${either('sortable')}:not(:empty):not(:has([part~='handle']))`, 'has no part="handle", so nobody can drag it.'],
]

const said = new WeakMap<Element, Set<string>>()
function check() {
  for (const [where, what] of clashes) {
    for (const element of document.querySelectorAll(where)) {
      const before = said.get(element) ?? new Set()
      if (before.has(what)) continue
      said.set(element, before.add(what))
      console.warn('webui.dev:', element, what)
    }
  }
}

if (first('build/check')) {
  let soon: ReturnType<typeof setTimeout>
  // A framework changes a page in many small steps, and only the last one counts.
  const later = () => (clearTimeout(soon), (soon = setTimeout(check, 100)))
  new MutationObserver(later).observe(document, { subtree: true, childList: true, attributes: true })
  document.addEventListener('submit', ({ target }) => {
    if ((target as Element).matches(either('undo')) && !document.querySelector('toast-region'))
      console.warn(
        'webui.dev:',
        target,
        'has undo, but the page has no <toast-region> to ask in, so it is sent at once.',
      )
  })
  later()
}
