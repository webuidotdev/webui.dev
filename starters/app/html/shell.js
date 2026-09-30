/**
 * Progressive enhancement for the site and app shells. Each feature looks for its markup and
 * does nothing when it is missing, so one file serves every page. The elements (<sheet-view>,
 * <combo-box>, <toast-region>, <scroll-area>, <hint-popover>) define themselves as they appear;
 * this file only wires the app's own actions to them.
 */
const schemeKey = 'color-scheme'
const apple = /Mac|iPhone|iPad/.test(navigator.userAgentData?.platform ?? navigator.platform)

/**
 * `search: false` leaves the search page to a framework that renders the results itself.
 * `navigate` opens a page chosen in the command palette; a client-side router passes its own.
 */
export function setup({ search = true, navigate = href => location.assign(href) } = {}) {
  setupSchemeToggle()
  if (search) setupSearchResults()
  setupShortcutLabels()
  setupDrawer()
  setupCommandPalette(navigate)
  setupNewProject()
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

/** Shortcut labels for this platform: `data-keys="Meta+K"` reads ⌘K on Apple devices and Ctrl K elsewhere. */
function setupShortcutLabels() {
  const symbols = apple ? { Meta: '⌘', Control: '⌃', Alt: '⌥', Shift: '⇧' } : { Meta: 'Ctrl', Control: 'Ctrl', Alt: 'Alt', Shift: 'Shift' }
  for (const kbd of document.querySelectorAll('kbd[data-keys]')) {
    const keys = kbd.dataset.keys.split('+').map(key => symbols[key] ?? key.toUpperCase())
    kbd.textContent = keys.join(apple ? '' : ' ')
  }
}

/**
 * Below 64rem the navigation is a drawer: a modal <dialog> whose <sheet-view side="start"> slides
 * it in and swipes it back. Following a link closes it with its animation (a client-side router
 * keeps the page, so the drawer must close itself); from 64rem the sidebar takes over.
 */
function setupDrawer() {
  const drawer = document.getElementById('drawer')
  if (!(drawer instanceof HTMLDialogElement)) return
  drawer.addEventListener('click', (event) => {
    const link = event.target instanceof Element ? event.target.closest('a[href]') : null
    if (!link || !drawer.open) return
    // A modified click or a new-tab link opens elsewhere: the drawer stays as it is.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target === '_blank') return
    requestClose(drawer)
  })
  const sidebar = matchMedia('(width >= 64rem)')
  sidebar.addEventListener('change', () => {
    if (sidebar.matches && drawer.open) drawer.close()
  })
}

/** Closes a dialog the way Escape does, so a <sheet-view> inside animates it out. */
function requestClose(dialog) {
  if (typeof dialog.requestClose === 'function') dialog.requestClose()
  else dialog.close()
}

/**
 * ⌘K or Ctrl+K opens the command palette: a <dialog> around <combo-box inline>, whose list stays
 * visible and highlights the best match as you type, keywords included. Choosing an option runs
 * it: `data-href` opens a page, `data-dialog` opens that dialog, `data-action` runs an action.
 * It opens and closes without animation: it is used many times a day.
 */
function setupCommandPalette(navigate) {
  const palette = document.getElementById('command-palette')
  if (!(palette instanceof HTMLDialogElement)) return
  const combo = palette.querySelector('combo-box')
  const input = combo?.querySelector('input')

  combo?.addEventListener('select', (event) => {
    // The field keeps the query rather than the option's name; the palette closes and runs it.
    event.preventDefault()
    const { href, dialog, action } = event.detail.option.dataset
    palette.close()
    if (href) navigate(href)
    else if (dialog) document.getElementById(dialog)?.showModal()
    else if (action === 'scheme') document.querySelector('.scheme-toggle')?.click()
  })

  // Every opening starts with an empty field and the whole list.
  palette.addEventListener('close', () => {
    if (!input?.value) return
    input.value = ''
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'deleteContent' }))
  })

  document.addEventListener('keydown', (event) => {
    if (event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey || event.isComposing) return
    event.preventDefault()
    if (palette.open) palette.close()
    else palette.showModal()
  })
}

/** "Create project" closes the dialog with returnValue "create"; a toast confirms it. */
function setupNewProject() {
  const dialog = document.getElementById('new-project')
  const form = dialog?.querySelector('form')
  if (!(dialog instanceof HTMLDialogElement) || !form) return
  dialog.addEventListener('close', () => {
    if (dialog.returnValue !== 'create') return
    dialog.returnValue = ''
    const name = String(new FormData(form).get('name') ?? '').trim()
    form.reset()
    toast({ title: 'Project created', description: name ? `“${name}” is in your projects.` : undefined, type: 'success' })
  })
}

/**
 * Shows a toast in the page's <toast-region> once the element is defined. Toasts are announced
 * politely and never take focus; Alt+T moves focus to them.
 */
export async function toast(options) {
  const region = document.querySelector('toast-region')
  if (!region) return
  await customElements.whenDefined('toast-region')
  region.show(options)
}

/**
 * Chromium resizes the layout for the on-screen keyboard (interactive-widget in the viewport meta);
 * Safari does not, so dialogs pinned to the bottom read the covered height from --keyboard-inset.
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
