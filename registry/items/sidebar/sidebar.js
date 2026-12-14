/**
 * Runs the sidebar: collapsing it (remembered in localStorage), and moving the navigation into
 * the drawer below 64rem and back beside the page from 64rem.
 *
 * ⌘B (Ctrl+B elsewhere) comes from the buttons' aria-keyshortcuts. With webui.dev/hotkeys started
 * in your entry module it presses whichever of the two buttons is showing:
 *
 *   import { init } from 'webui.dev/hotkeys'
 *   init()
 *
 * Without it, the listener at the end of this file does the same, and it steps aside for any
 * shortcut handler that got to the key first.
 */
const key = 'sidebar'
const wide = matchMedia('(width >= 64rem)')

/** Moves a node, keeping its state (focus, scroll) where the browser can: moveBefore(). */
function move(parent, node, before = null) {
  if (typeof parent.moveBefore === 'function') {
    try {
      parent.moveBefore(node, before)
      return
    } catch {
      // Not movable in this state (a disconnected parent, another document): insert instead.
    }
  }
  parent.insertBefore(node, before)
}

/** Turns transitions off until the change has painted: keyboard changes never animate. */
function instantly(element) {
  element.setAttribute('data-transitions', 'none')
  requestAnimationFrame(() => requestAnimationFrame(() => element.removeAttribute('data-transitions')))
}

for (const layout of document.querySelectorAll('.sidebar-layout')) {
  const nav = layout.querySelector('.sidebar-nav')
  const drawer = layout.querySelector('.sidebar-drawer')
  const sheet = drawer?.querySelector('sheet-view')
  const toggle = layout.querySelector('.sidebar-toggle')
  const open = layout.querySelector('.sidebar-open')
  if (!nav || !drawer || !sheet) continue

  // The inline script restores the state before the first paint; this covers a page where it
  // didn't run (removed, or blocked by a CSP without its hash).
  try {
    if (!layout.dataset.sidebar && localStorage.getItem(key) === 'collapsed') layout.dataset.sidebar = 'collapsed'
  } catch {
    // Storage unavailable: the sidebar starts expanded.
  }

  const collapsed = () => layout.dataset.sidebar === 'collapsed'
  const sync = () => toggle?.setAttribute('aria-expanded', String(!collapsed()))

  toggle?.addEventListener('click', (event) => {
    const next = !collapsed()
    // A click with no pointer behind it (detail 0) came from Enter, Space or a shortcut.
    if (event.detail === 0) instantly(layout)
    if (next) layout.dataset.sidebar = 'collapsed'
    else delete layout.dataset.sidebar
    try {
      localStorage.setItem(key, next ? 'collapsed' : 'expanded')
    } catch {
      // Storage can be unavailable (private modes): the sidebar still collapses on this page.
    }
    sync()
  })

  /** Beside the page from 64rem, in the drawer below: the same <nav>, never a copy. */
  const place = () => {
    if (wide.matches) {
      if (drawer.open) drawer.close()
      if (nav.parentElement !== layout) move(layout, nav, drawer)
    } else if (nav.parentElement !== sheet) {
      move(sheet, nav)
    }
  }
  place()
  wide.addEventListener('change', place)

  // Following a link in the drawer closes it, with its animation, and marks the link current.
  // Pages that load a new document for every link get the same from the next page.
  nav.addEventListener('click', (event) => {
    const link = event.target instanceof Element ? event.target.closest('a[href]') : null
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    if (link.target === '_blank' || link.classList.contains('sidebar-brand')) return
    for (const current of nav.querySelectorAll('[aria-current="page"]')) current.removeAttribute('aria-current')
    link.setAttribute('aria-current', 'page')
    if (!drawer.open) return
    if (typeof drawer.requestClose === 'function') drawer.requestClose()
    else drawer.close()
  })

  sync()
  if (toggle) toggle.hidden = false
  if (open) open.hidden = false
  // Transitions start once the restored state has painted: nothing animates on load.
  requestAnimationFrame(() => requestAnimationFrame(() => layout.setAttribute('data-ready', '')))
}

// ⌘B / Ctrl+B for pages without webui.dev/hotkeys. On the window, so a handler on the document
// (the hotkeys module, an editor) runs first and can cancel the event.
const apple = /mac|iphone|ipad|ipod/i.test(navigator.userAgentData?.platform || navigator.platform || '')
addEventListener('keydown', (event) => {
  if (event.defaultPrevented || event.repeat || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'b') return
  if (apple ? !event.metaKey || event.ctrlKey : !event.ctrlKey || event.metaKey) return
  // In rich text ⌘B means bold.
  if (event.target instanceof HTMLElement && event.target.isContentEditable) return
  const drawer = document.querySelector('.sidebar-drawer[open]')
  if (drawer) {
    event.preventDefault()
    if (typeof drawer.requestClose === 'function') drawer.requestClose()
    else drawer.close()
    return
  }
  const button = [...document.querySelectorAll('.sidebar-toggle, .sidebar-open')].find(
    (candidate) => !candidate.closest('[inert]') && (candidate.checkVisibility?.() ?? candidate.getClientRects().length > 0),
  )
  if (!button || document.querySelector('dialog:modal')) return
  event.preventDefault()
  button.click()
})
