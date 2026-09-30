/**
 * Filters and shuffles the list inside a view transition, so every card moves to its new place.
 *
 * transition() below follows the same order as transition() in webui.dev/transitions (a view
 * transition where there is one, an instant update everywhere else, and always under reduced
 * motion), with this list's type. With a bundler you can import that one instead:
 *
 *   import { transition } from 'webui.dev/transitions'
 *   transition(update, { types: ['list-transitions'] })
 *
 * Changes made from the keyboard update at once: arrowing through the filter shouldn't make the
 * list dance on every key.
 */
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
// The CSS names the cards only during a transition of this type, so types are required.
const typed = typeof ViewTransition !== 'undefined' && 'types' in ViewTransition.prototype

let fromKeyboard = false
addEventListener('keydown', () => (fromKeyboard = true), { capture: true })
addEventListener('pointerdown', () => (fromKeyboard = false), { capture: true })

function transition(update) {
  if (fromKeyboard || reducedMotion.matches || !typed || typeof document.startViewTransition !== 'function') {
    update()
    return
  }
  document.startViewTransition({ update, types: ['list-transitions'] })
}

// Where `match-element` is missing (Chromium before 137, Safari before 18.4), each card is named
// after its id instead, through a constructed stylesheet (a strict CSP allows those).
if (!CSS.supports('view-transition-name', 'match-element')) {
  const sheet = new CSSStyleSheet()
  const rules = [...document.querySelectorAll('.list-transitions-list > li[id]')].map(
    (item) => `:root:active-view-transition-type(list-transitions) #${CSS.escape(item.id)} { view-transition-name: list-transitions-${CSS.escape(item.id)}; }`,
  )
  sheet.replaceSync(rules.join('\n'))
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
}

const plural = new Intl.PluralRules(document.documentElement.lang || undefined)
const noun = { one: 'project', other: 'projects' }

for (const section of document.querySelectorAll('.list-transitions')) {
  const list = section.querySelector('.list-transitions-list')
  const status = section.querySelector('.list-transitions-status')
  if (!list) continue
  const items = [...list.children]

  const count = (suffix = '') => {
    if (!status) return
    const shown = items.filter((item) => !item.hidden).length
    status.textContent = `${shown} ${noun[plural.select(shown)] ?? noun.other}${suffix}`
  }

  section.addEventListener('change', (event) => {
    const input = event.target
    if (!(input instanceof HTMLInputElement) || input.type !== 'radio' || !input.checked) return
    transition(() => {
      for (const item of items) item.hidden = input.value !== 'all' && item.dataset.team !== input.value
      count()
    })
  })

  section.querySelector('.list-transitions-shuffle')?.addEventListener('click', () => {
    const current = [...list.children]
    if (current.length < 2) return
    let next = current
    // A shuffle that lands on the same order would look like nothing happened.
    while (next.every((item, index) => item === current[index])) {
      next = [...current]
      for (let i = next.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[next[i], next[j]] = [next[j], next[i]]
      }
    }
    transition(() => {
      list.append(...next)
      count(', in a new order')
    })
  })
}
