// Browser checks of the built tokens (run `node scripts/build.mjs` first) on Chromium,
// Firefox and WebKit. Narrow engines with UI_TEST_BROWSERS=chromium.
import { defineConfig } from 'vitest/config'
import { browser } from '../../tooling/test/config.ts'
import { emulateMedia } from './test/commands.ts'

const shared = browser()

export default defineConfig({
  root: import.meta.dirname,
  optimizeDeps: { include: ['culori'] },
  test: {
    name: 'tokens',
    include: ['test/**/*.test.ts'],
    attachmentsDir: '.vitest-attachments',
    browser: { ...shared, commands: { ...shared.commands, emulateMedia } },
  },
})
