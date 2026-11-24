// The site's type sets: a text face and a code face, picked beside the accent and restored before
// the first paint (app/plugins/head.server.ts). The faces are self-hosted variable fonts
// (@fontsource-variable); each @font-face downloads only when a set uses it, and only the scripts
// a page shows. app/assets/css/type.css maps each set to --font-sans and --font-mono.

export const TYPEFACES = [
  { id: 'geometric', label: 'Geologica', sans: 'Geologica', mono: 'Martian Mono' },
  { id: 'grotesk', label: 'Geist', sans: 'Geist', mono: 'Geist Mono' },
  { id: 'classic', label: 'Inter', sans: 'Inter', mono: 'JetBrains Mono' },
  { id: 'rounded', label: 'Nunito', sans: 'Nunito', mono: 'JetBrains Mono' },
  { id: 'system', label: 'System', sans: 'the system UI font', mono: 'the system monospace font' },
] as const

export type TypefaceId = (typeof TYPEFACES)[number]['id']

/** The default set: no attribute on <html>. */
export const DEFAULT_TYPEFACE: TypefaceId = 'geometric'
export const TYPEFACE_STORAGE = 'typeface'

export const isTypeface = (value: unknown): value is TypefaceId => TYPEFACES.some((entry) => entry.id === value)

/** Sets (or clears, for the default) data-typeface on <html> and remembers the choice. */
export function applyTypeface(id: TypefaceId) {
  const root = document.documentElement
  if (id === DEFAULT_TYPEFACE) delete root.dataset.typeface
  else root.dataset.typeface = id
  try {
    if (id === DEFAULT_TYPEFACE) localStorage.removeItem(TYPEFACE_STORAGE)
    else localStorage.setItem(TYPEFACE_STORAGE, id)
  } catch {
    // Storage can be blocked; the choice lasts for this page.
  }
}
