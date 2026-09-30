/**
 * Switches between the light and dark scheme with a circular reveal from the button.
 *
 * Two states, like the platform: follow the device, or pin the opposite scheme. The choice is
 * the `color-scheme` meta tag (the CSS defaults to the system scheme, so a page without this
 * script still themes correctly) and is kept in localStorage under "color-scheme", the key the
 * starters' head script reads before the first paint.
 *
 * The switch runs inside a view transition: the old page stays still, and the new one is
 * uncovered by a clip-path circle that grows from the button, on --duration-sheet and
 * --ease-in-out. Other transitions are suspended while the colors change ([data-transitions]),
 * so every hover color lands at once. From the keyboard, under reduced motion and where view
 * transitions are missing, the colors switch instantly.
 */
const key = 'color-scheme'
const root = document.documentElement
const system = matchMedia('(prefers-color-scheme: dark)')
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const typed = typeof ViewTransition !== 'undefined' && 'types' in ViewTransition.prototype
const colorScheme = document.querySelector('meta[name="color-scheme"]')
const toggles = [...document.querySelectorAll('button.theme-reveal')]

const stored = () => {
  try {
    const value = localStorage.getItem(key)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    // Storage can be unavailable (private modes, blocked cookies): the page follows the device.
    return null
  }
}

function store(scheme) {
  try {
    if (scheme) localStorage.setItem(key, scheme)
    else localStorage.removeItem(key)
  } catch {
    // The switch still applies to this page.
  }
}

/** Writes the scheme into the meta tags: `null` follows the device. */
function applyScheme(scheme) {
  if (colorScheme) colorScheme.content = scheme ?? 'light dark'
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
    meta.dataset.media ??= meta.media
    meta.media = scheme ? (meta.dataset.media.includes(scheme) ? 'all' : 'not all') : meta.dataset.media
  }
}

/** Suspends every transition until the new colors have painted. */
function still() {
  root.setAttribute('data-transitions', 'none')
  return () => requestAnimationFrame(() => requestAnimationFrame(() => root.removeAttribute('data-transitions')))
}

/** Reads a duration token (`500ms`, `0.5s`) in milliseconds. */
function duration(name, fallback) {
  const value = getComputedStyle(root).getPropertyValue(name).trim()
  const number = Number.parseFloat(value)
  if (!Number.isFinite(number)) return fallback
  return value.endsWith('ms') ? number : number * 1000
}

function reveal(from, update, { instant = false } = {}) {
  const release = still()
  if (instant || reducedMotion.matches || typeof document.startViewTransition !== 'function') {
    update()
    release()
    return
  }
  const rect = from.getBoundingClientRect()
  const x = rect.left + rect.width / 2
  const y = rect.top + rect.height / 2
  // The circle ends at the farthest corner of the viewport.
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  if (!typed) root.setAttribute('data-theme-reveal', '')
  const transition = typed ? document.startViewTransition({ update, types: ['theme-reveal'] }) : document.startViewTransition(update)
  transition.ready
    .then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        {
          duration: duration('--duration-sheet', 500),
          easing: getComputedStyle(root).getPropertyValue('--ease-in-out').trim() || 'ease-in-out',
          pseudoElement: '::view-transition-new(root)',
        },
      )
    })
    .catch(() => {})
  transition.finished.finally(() => {
    root.removeAttribute('data-theme-reveal')
    release()
  })
}

function render() {
  const opposite = system.matches ? 'light' : 'dark'
  const pinned = stored() === opposite
  for (const toggle of toggles) {
    // The button names the scheme it switches to, and is pressed while that scheme is pinned.
    const next = pinned ? (opposite === 'dark' ? 'light' : 'dark') : opposite
    toggle.dataset.next = next
    toggle.setAttribute('aria-label', opposite === 'dark' ? 'Dark theme' : 'Light theme')
    toggle.setAttribute('aria-pressed', String(pinned))
    toggle.hidden = false
  }
}

for (const toggle of toggles) {
  toggle.addEventListener('click', (event) => {
    const opposite = system.matches ? 'light' : 'dark'
    const next = stored() === opposite ? null : opposite
    store(next)
    // A click with no pointer behind it (detail 0) came from Enter or Space.
    reveal(
      toggle,
      () => {
        applyScheme(next)
        render()
      },
      { instant: event.detail === 0 },
    )
  })
}

// A pinned scheme from an earlier visit. The starters apply it in <head> before the first paint;
// this covers pages without that script.
if (stored()) applyScheme(stored())
system.addEventListener('change', render)
render()
