// Shared Vitest browser-mode configuration (Node side). Package configs use it so every
// browser suite runs the same engines, viewport and gesture commands:
//
//   import { browser, testImports } from '../../tooling/test/config.ts'
//   export default defineConfig({ plugins: [testImports(import.meta.dirname)], test: { browser: browser() } })
//
// UI_TEST_BROWSERS narrows the engines, e.g. `UI_TEST_BROWSERS=chromium pnpm test`.
import { playwright } from '@vitest/browser-playwright'
import { commands } from './commands.ts'

export { testDir, testImports } from './imports.ts'

export const engines = ['chromium', 'firefox', 'webkit'] as const
export type Engine = (typeof engines)[number]

/**
 * Engines that run one test file at a time. Firefox drops some of Playwright's real mouse and
 * keyboard input to test pages that run in parallel in the background, so tests that use
 * `userEvent` or the gesture commands fail at random there. In Chromium, parallel files share one
 * page, and the touch gesture commands turn on touch emulation for the whole page: while one file
 * swipes, the others match `(pointer: coarse)` (a select-picker test then takes the touch path).
 * Serial files cost little: the other engines and projects still run in parallel.
 */
export const serialEngines: readonly Engine[] = ['firefox', 'chromium']

/** Engines to run: `UI_TEST_BROWSERS` (comma-separated) or all three. */
export function selectedEngines(value = process.env.UI_TEST_BROWSERS): Engine[] {
  if (!value) return [...engines]
  const wanted = value.split(',').map((name) => name.trim())
  const unknown = wanted.filter((name) => !engines.includes(name as Engine))
  if (unknown.length) throw new Error(`UI_TEST_BROWSERS: unknown engine ${unknown.join(', ')}. Use ${engines.join(', ')}.`)
  return engines.filter((engine) => wanted.includes(engine))
}

export interface BrowserOptions {
  /** Engines to run. Default: `UI_TEST_BROWSERS`, or all three. */
  engines?: Engine[]
  /** Engines whose test files run one at a time. Default: `serialEngines`. */
  serial?: readonly Engine[]
  /** Extra Chromium switches, for example to turn on an API that is still behind a feature flag. */
  chromiumArgs?: string[]
}

/** The `test.browser` block: Playwright, headless, one instance per engine, gesture commands. */
export function browser(options: BrowserOptions = {}) {
  const { engines: selected = selectedEngines(), serial = serialEngines, chromiumArgs = [] } = options
  return {
    enabled: true,
    provider: playwright(),
    headless: true,
    // Same size as Playwright's page, so the test iframe isn't scaled and gesture maths stay 1:1.
    viewport: { width: 1280, height: 720 },
    instances: selected.map((engine) => ({
      browser: engine,
      ...(serial.includes(engine) && { fileParallelism: false }),
      ...(engine === 'chromium' && chromiumArgs.length > 0 && { provider: playwright({ launchOptions: { args: chromiumArgs } }) }),
    })),
    commands,
    screenshotFailures: false,
  }
}
