// Options shared by the browser-side media helper (media.ts) and the server-side Playwright
// command that applies them (commands.ts). They mirror Playwright's `page.emulateMedia()`.
// `null` turns that emulation off again; a key left out keeps its current value.

export interface MediaOptions {
  /** `prefers-reduced-motion`. */
  reducedMotion?: 'reduce' | 'no-preference' | null
  /** `forced-colors` (Windows High Contrast and similar). */
  forcedColors?: 'active' | 'none' | null
  /** `prefers-contrast`. */
  contrast?: 'more' | 'no-preference' | null
  /** `prefers-color-scheme`. */
  colorScheme?: 'light' | 'dark' | null
  /** The CSS media type. */
  media?: 'screen' | 'print' | null
}

/** Every media feature the command can emulate. */
export const MEDIA_FEATURES = ['reducedMotion', 'forcedColors', 'contrast', 'colorScheme', 'media'] as const satisfies readonly (keyof MediaOptions)[]
