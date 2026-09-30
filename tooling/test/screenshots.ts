// Screenshots for ad-hoc visual QA: look at what a test renders, in each engine, without adding
// a reference image. They go to tooling/visual/qa/, which git ignores, never next to the test
// (page.screenshot()'s default `__screenshots__/` folder holds committed references):
//
//   import { screenshot } from '@ui/test/screenshots'
//
//   await screenshot('dragged', { element: sheet })
//   // → tooling/visual/qa/packages/elements/sheet-view/sheet-view.test.ts/dragged-chromium.png
//
// It is page.screenshot() with its `path` set to that folder (the only folder the helper
// writes to; the server command refuses names that aren't plain file names). Delete the
// call before committing: screenshots cost time on every run, and CI discards them.
// Visual regression tests with committed references live in tooling/visual (`pnpm test:visual`).
import { commands, page } from 'vitest/browser'
import type { ScreenshotOptions } from 'vitest/browser'

declare module 'vitest/browser' {
  interface BrowserCommands {
    screenshotPath: (name: string) => Promise<string>
  }
}

export type QaScreenshotOptions = Omit<ScreenshotOptions, 'path' | 'save' | 'base64'>

/** Where `screenshot(name)` saves in this test file and engine (absolute path). */
export function screenshotPath(name: string) {
  return commands.screenshotPath(name)
}

/** Saves a screenshot of the test frame (or of `options.element`) to the QA folder. Resolves with its path. */
export async function screenshot(name: string, options: QaScreenshotOptions = {}) {
  const path = await commands.screenshotPath(name)
  await page.screenshot({ ...options, path })
  return path
}
