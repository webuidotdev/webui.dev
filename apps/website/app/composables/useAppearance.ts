// The site's color scheme and theme. The inline script in <head> applies stored choices before
// the first paint (plugins/head.server.ts); this composable changes them afterwards. State is read
// from the DOM after hydration (plugins/appearance.client.ts), so server and client render alike.

export type Scheme = 'light' | 'dark'
export type SiteTheme = 'default' | 'flat' | 'depth' | 'mono'

export const siteThemes: { value: SiteTheme; label: string }[] = [
  { value: 'default', label: 'Default' },
  { value: 'flat', label: 'Flat' },
  { value: 'depth', label: 'Depth' },
  { value: 'mono', label: 'Mono' },
]

/** localStorage keys, shared with the inline script and the starters. */
export const storageKeys = { scheme: 'color-scheme', theme: 'theme' } as const

export function isScheme(value: unknown): value is Scheme {
  return value === 'light' || value === 'dark'
}

export function isSiteTheme(value: unknown): value is SiteTheme {
  return siteThemes.some((theme) => theme.value === value)
}

function store(key: string, value: string | null) {
  try {
    if (value) localStorage.setItem(key, value)
    else localStorage.removeItem(key)
  } catch {
    // Storage can be unavailable (private mode, blocked cookies); the choice lasts for this page.
  }
}

/** Writes a pinned scheme (or none, to follow the system) into the color-scheme and theme-color metas. */
export function applyScheme(pinned: Scheme | null) {
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', pinned ?? 'light dark')
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.dataset.media ??= meta.media
    const media = meta.dataset.media
    meta.media = pinned ? (media.includes(pinned) ? 'all' : 'not all') : media
  }
}

export function applyTheme(theme: SiteTheme) {
  const root = document.documentElement
  if (theme === 'default') delete root.dataset.theme
  else root.dataset.theme = theme
}

/** Everything recolors at once; transitions would smear it (the CSS honors data-transitions). */
export function withoutTransitions(update: () => void) {
  const root = document.documentElement
  root.dataset.transitions = 'none'
  update()
  requestAnimationFrame(() => requestAnimationFrame(() => delete root.dataset.transitions))
}

export function useAppearance() {
  const pinned = useState<Scheme | null>('appearance-scheme', () => null)
  const systemDark = useState('appearance-system-dark', () => false)
  const theme = useState<SiteTheme>('appearance-theme', () => 'default')
  const ready = useState('appearance-ready', () => false)

  const system = computed<Scheme>(() => (systemDark.value ? 'dark' : 'light'))
  const scheme = computed<Scheme>(() => pinned.value ?? system.value)

  /**
   * Two states, not three: follow the system, or pin the opposite. Choosing the scheme the
   * system already has goes back to following it.
   */
  function toggleScheme() {
    const next: Scheme = scheme.value === 'dark' ? 'light' : 'dark'
    pinned.value = next === system.value ? null : next
    withoutTransitions(() => applyScheme(pinned.value))
    store(storageKeys.scheme, pinned.value)
  }

  function setTheme(next: SiteTheme) {
    theme.value = next
    withoutTransitions(() => applyTheme(next))
    store(storageKeys.theme, next === 'default' ? null : next)
  }

  return { scheme, pinned, system, systemDark, theme, ready, toggleScheme, setTheme }
}
