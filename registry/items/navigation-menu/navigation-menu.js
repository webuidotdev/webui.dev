/**
 * Runs the navigation menu on top of what the markup already does (each button opens its
 * <pop-over> on click through commandfor, and on hover through interestfor):
 *
 * - Moving from an open panel to another button switches panels in one view transition of type
 *   `navigation-menu` plus `forward` or `back`, so the surface resizes and slides instead of
 *   closing and opening. From the keyboard, under reduced motion and without view transitions,
 *   the switch is instant.
 * - Keyboard focus doesn't open a panel on its own (interest from focus is canceled): tabbing
 *   along the bar stays calm, and Enter or Space opens a panel, as in a disclosure.
 * - A click on a button whose panel opened on hover keeps the panel open, and pins it: moving
 *   the pointer away doesn't close it, pressing outside or Escape does.
 * - Keeps aria-expanded on each button in step with its panel.
 */
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const typed = typeof ViewTransition !== 'undefined' && 'types' in ViewTransition.prototype

let fromKeyboard = false
addEventListener('keydown', () => (fromKeyboard = true), { capture: true })
addEventListener('pointerdown', () => (fromKeyboard = false), { capture: true })

for (const nav of document.querySelectorAll('.navigation-menu')) {
  const panels = [...nav.querySelectorAll('.navigation-menu-panel')]
  const triggerOf = (panel) => nav.querySelector(`[commandfor="${CSS.escape(panel.id)}"]`)
  /** Panels opened by a click or a key stay open until dismissed: the CSS keeps their interest. */
  const pin = (panel, on) => triggerOf(panel)?.toggleAttribute('data-pinned', on)
  const pinned = (panel) => triggerOf(panel)?.hasAttribute('data-pinned') ?? false
  let switching = false

  for (const panel of panels) {
    const trigger = triggerOf(panel)

    panel.addEventListener('beforetoggle', (event) => {
      if (event.newState !== 'open' || switching) return
      const open = panels.find((other) => other !== panel && other.matches(':popover-open'))
      if (!open || fromKeyboard || reducedMotion.matches || !typed || typeof document.startViewTransition !== 'function') return
      // A sheet (phones) doesn't switch in place: it closes and the next one rises.
      if (open.matches(':state(sheet)')) return
      event.preventDefault()
      const direction = panels.indexOf(panel) > panels.indexOf(open) ? 'forward' : 'back'
      switching = true
      nav.setAttribute('data-switching', '')
      if (pinned(open)) pin(panel, true)
      const transition = document.startViewTransition({
        update: () => panel.showPopover({ source: trigger ?? undefined }),
        types: ['navigation-menu', direction],
      })
      transition.finished.finally(() => {
        switching = false
        nav.removeAttribute('data-switching')
      })
    })

    // The button says whether its panel is open, whichever way it opened.
    panel.addEventListener('toggle', (event) => {
      const open = event.newState === 'open'
      trigger?.setAttribute('aria-expanded', String(open))
      if (!open) pin(panel, false)
    })

    // Interest that comes from keyboard focus rather than the pointer doesn't open the panel.
    // (The interestfor polyfill's events can't be canceled: the CSS delay covers it there.)
    panel.addEventListener('interest', (event) => {
      const source = event.source ?? trigger
      if (source && !source.matches(':hover')) event.preventDefault()
    })

    // A click on the button of a panel that hover opened pins it instead of closing it.
    panel.addEventListener('command', (event) => {
      if (event.command !== 'toggle-popover') return
      if (panel.matches(':popover-open')) {
        if (pinned(panel)) return
        event.preventDefault()
      }
      pin(panel, true)
    })
  }
}
