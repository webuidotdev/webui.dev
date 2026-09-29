/**
 * Progressive enhancement for the site and app shells. Each feature looks for its markup and
 * does nothing when it is missing, so one file serves every page. Without JavaScript the pages
 * still work: links navigate, forms submit, dialogs and the drawer open through invoker commands.
 */
const schemeKey = 'color-scheme'

/** `search: false` leaves the search page to a framework that renders the results itself. */
export function setup({ search = true } = {}) {
  setupSchemeToggle()
  if (search) setupSearchResults()
  setupDrawer()
  setupCommandPalette()
  setupKeyboardInset()
}

/**
 * Two states, like the platform: follow the device, or pin the opposite scheme.
 * The inline script in <head> applies a pinned scheme before the first paint.
 */
function setupSchemeToggle() {
  const toggles = document.querySelectorAll('.scheme-toggle')
  if (toggles.length === 0) return
  const system = matchMedia('(prefers-color-scheme: dark)')
  const stored = () => {
    try {
      return localStorage.getItem(schemeKey)
    } catch {
      return null
    }
  }

  const render = () => {
    const opposite = system.matches ? 'light' : 'dark'
    for (const toggle of toggles) {
      toggle.textContent = opposite === 'dark' ? 'Dark theme' : 'Light theme'
      toggle.setAttribute('aria-pressed', String(stored() === opposite))
      toggle.hidden = false
    }
  }

  for (const toggle of toggles) {
    toggle.addEventListener('click', () => {
      const opposite = system.matches ? 'light' : 'dark'
      const next = stored() === opposite ? null : opposite
      try {
        if (next) localStorage.setItem(schemeKey, next)
        else localStorage.removeItem(schemeKey)
      } catch {
        // storage can be unavailable (private modes); the switch still applies to this page
      }
      withoutTransitions(() => applyScheme(next))
      render()
    })
  }
  system.addEventListener('change', render)
  render()
}

function applyScheme(scheme) {
  document.querySelector('meta[name="color-scheme"]').content = scheme ?? 'light dark'
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
    meta.dataset.media ??= meta.media
    meta.media = scheme ? (meta.dataset.media.includes(scheme) ? 'all' : 'not all') : meta.dataset.media
  }
}

/** Colors change at once when the scheme switches, instead of every transition animating. */
function withoutTransitions(change) {
  const still = new CSSStyleSheet()
  still.replaceSync('*, *::before, *::after { transition: none !important; }')
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, still]
  change()
  // the next frame renders the new colors with transitions off; the one after turns them back on
  requestAnimationFrame(() => requestAnimationFrame(() => {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter(sheet => sheet !== still)
  }))
}

/** Site search: without JavaScript the page lists every page; with it, the matching ones. */
function setupSearchResults() {
  const results = document.querySelector('.search-results')
  if (!results) return
  const query = new URLSearchParams(location.search).get('q')?.trim() ?? ''
  const field = document.querySelector('input[type="search"][name="q"]')
  if (field) field.value = query
  if (!query) return

  const words = query.toLowerCase().split(/\s+/)
  let count = 0
  for (const item of results.children) {
    const match = words.every(word => item.textContent.toLowerCase().includes(word))
    item.hidden = !match
    if (match) count++
  }
  const status = document.querySelector('.search-status')
  if (!status) return
  const pages = { one: 'page matches', other: 'pages match' }
  const rule = new Intl.PluralRules(document.documentElement.lang).select(count)
  status.textContent = count === 0
    ? `No page matches “${query}”.`
    : `${count} ${pages[rule] ?? pages.other} “${query}”.`
}

/**
 * The navigation popover is a drawer below 64rem. While it is open the rest of the page is
 * inert, like behind a modal; focus moves in and comes back to the button when it closes.
 */
function setupDrawer() {
  const nav = document.getElementById('nav')
  if (!nav?.hasAttribute('popover') || !('popover' in HTMLElement.prototype)) return
  const background = () => [...document.querySelectorAll('.skip-link, .app-shell > :not(#nav)')]

  nav.addEventListener('beforetoggle', (event) => {
    const open = event.newState === 'open'
    for (const element of background()) element.inert = open
  })
  nav.addEventListener('toggle', (event) => {
    if (event.newState === 'open') nav.querySelector('[aria-current="page"], a')?.focus()
  })
  nav.addEventListener('click', (event) => {
    if (event.target.closest('a') && nav.matches(':popover-open')) nav.hidePopover()
  })
  const sidebar = matchMedia('(width >= 64rem)')
  sidebar.addEventListener('change', () => {
    if (sidebar.matches && nav.matches(':popover-open')) nav.hidePopover()
  })
}

/**
 * ⌘K or Ctrl+K opens the command palette, typing filters it, Enter opens the first match.
 * It opens and closes without animation: it is used many times a day.
 */
function setupCommandPalette() {
  const palette = document.getElementById('command-palette')
  if (!palette) return
  const input = palette.querySelector('input[type="search"]')
  const items = [...palette.querySelectorAll('.command-results > li')]
  const empty = palette.querySelector('.command-empty')

  const filter = () => {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean)
    let shown = 0
    for (const item of items) {
      item.hidden = !words.every(word => item.textContent.toLowerCase().includes(word))
      if (!item.hidden) shown++
    }
    if (empty) empty.hidden = shown > 0
  }

  input?.addEventListener('input', filter)
  input?.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.isComposing) return
    event.preventDefault()
    items.find(item => !item.hidden)?.querySelector('a, button')?.click()
  })
  palette.addEventListener('close', () => {
    if (!input) return
    input.value = ''
    filter()
  })

  document.addEventListener('keydown', (event) => {
    if (event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return
    event.preventDefault()
    if (palette.open) palette.close()
    else palette.showModal()
  })

  const apple = /Mac|iPhone|iPad/.test(navigator.userAgentData?.platform ?? navigator.platform)
  for (const kbd of document.querySelectorAll('.search-button kbd')) kbd.textContent = apple ? '⌘K' : 'Ctrl K'
}

/**
 * Chromium resizes the layout for the on-screen keyboard (interactive-widget in the viewport meta);
 * Safari does not, so bars pinned to the bottom read the covered height from --keyboard-inset.
 */
function setupKeyboardInset() {
  if (!document.querySelector('.app-shell') || !window.visualViewport) return
  const sheet = new CSSStyleSheet()
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  const update = () => {
    const covered = Math.max(0, window.innerHeight - visualViewport.height - visualViewport.offsetTop)
    sheet.replaceSync(`:root { --keyboard-inset: ${Math.round(covered)}px; }`)
  }
  visualViewport.addEventListener('resize', update)
  update()
}

setup()
