// Browser checks of the built CSS (run `node scripts/build.mjs` first) on Chromium, Firefox and
// WebKit. Narrow engines with UI_TEST_BROWSERS=chromium.
import { defineConfig } from 'vitest/config'
import { browser, testImports } from '../../tooling/test/config.ts'
import { emulateMedia } from './test/commands.ts'

const shared = browser()

export default defineConfig({
  root: import.meta.dirname,
  plugins: [testImports(import.meta.dirname)],
  test: {
    name: 'css',
    include: ['test/**/*.test.ts'],
    browser: { ...shared, commands: { ...shared.commands, emulateMedia } },
  },
})
