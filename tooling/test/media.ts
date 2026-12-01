// User preference emulation for browser-mode tests. It goes through Playwright
// (`page.emulateMedia()`, see commands.ts), so CSS media queries, matchMedia() and its `change`
// events all follow it, in every engine, instead of a stubbed matchMedia that only script sees.
//
//   await emulateMedia({ reducedMotion: 'reduce' })
//   await emulateMedia({ forcedColors: 'active', colorScheme: 'dark' })
//   await emulateMedia({ contrast: 'more' })
//
// It resolves once the test frame reports the new values: Firefox passes some of them (the color
// scheme) on to the frame only at its next rendering update. Emulation applies to the whole test
// page, which runs the next test files too: whatever a test file emulates is reset after each of
// its tests. `resetMedia()` resets it earlier.
import { afterEach } from 'vitest'
import { commands } from 'vitest/browser'
import type { MediaOptions } from './media-options.ts'

export type { MediaOptions } from './media-options.ts'

declare module 'vitest/browser' {
  interface BrowserCommands {
    emulateMedia: (options: MediaOptions) => Promise<void>
  }
}

const QUERIES = {
  reducedMotion: 'prefers-reduced-motion',
  forcedColors: 'forced-colors',
  contrast: 'prefers-contrast',
  colorScheme: 'prefers-color-scheme',
} as const

/** A rendering update, or 50 ms where frames don't run (a page in the background). */
const update = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve())
    setTimeout(resolve, 50)
  })

/** True when this frame reports every value `options` sets (turned-off features can't be checked). */
function reported(options: MediaOptions) {
  return Object.entries(options).every(([feature, value]) => {
    if (value === null || value === undefined) return true
    const query = feature === 'media' ? value : `(${QUERIES[feature as keyof typeof QUERIES]}: ${value})` // explicit: Object.entries widens keys to string
    // A fresh query list each time: reading `matches` on the test's own list would make Chromium
    // skip that list's change event.
    return matchMedia(query).matches
  })
}

/** Waits a few rendering updates at most for the frame to report `options`. */
async function settle(options: MediaOptions) {
  await update()
  for (let attempt = 0; attempt < 10 && !reported(options); attempt++) await update()
}

let emulating = false

/**
 * Emulates media features and resolves once this frame reports them. Keys left out keep their
 * value; `null` turns one off. Some combinations can't all hold (Firefox derives the color scheme
 * from the forced palette while forced colors are active): it then resolves after a few frames.
 */
export async function emulateMedia(options: MediaOptions) {
  emulating = true
  await commands.emulateMedia(options)
  await settle(options)
}

/**
 * The values Playwright emulates on a new page. A reset returns to these, not to `null`: `null`
 * means the machine's own settings, and a CI runner's are not a desktop's (WebKit on Linux reports
 * reduced motion there).
 */
const DEFAULTS = { reducedMotion: 'no-preference', forcedColors: 'none', contrast: 'no-preference', colorScheme: 'light', media: null } satisfies Required<MediaOptions>

/** Puts every media feature back to the test defaults: no preferences, light, the screen type. */
export async function resetMedia() {
  emulating = false
  await commands.emulateMedia(DEFAULTS)
  await update()
}

afterEach(async () => {
  if (emulating) await resetMedia()
})
