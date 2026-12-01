// @ui/core tests (element runtime, controllers, modules) in Vitest browser mode on Chromium,
// Firefox and WebKit, through the shared setup in tooling/test/config.ts:
// UI_TEST_BROWSERS=chromium narrows the engines, and Firefox runs one file at a time so real
// input (userEvent, gestures) always reaches the page.
import { defineConfig } from 'vitest/config'
import { browser } from '../../tooling/test/config.ts'

export default defineConfig({
  root: import.meta.dirname,
  // Pre-bundle every runtime dependency up front. A dependency discovered mid-run makes Vite
  // re-optimize and reload the page ("Vite unexpectedly reloaded a test"), which breaks the
  // test files that are importing at that moment. The polyfills are dynamic imports, so Vite's
  // scan doesn't find them.
  optimizeDeps: {
    include: [
      '@vue/reactivity',
      'lit',
      'motion',
      '@dnd-kit/abstract',
      '@dnd-kit/dom',
      '@dnd-kit/dom/sortable',
      'interestfor',
      'dialog-closedby-polyfill',
      'invokers-polyfill/fn',
    ],
  },
  test: {
    name: 'core',
    include: ['test/**/*.test.ts'],
    setupFiles: ['../../tooling/test/live-regions.ts'],
    // Chromium runs with its tool registry (`document.modelContext`, WebMCP) switched on, so
    // test/modules/tools.test.ts also checks webui.dev/tools against the real thing. Where the
    // switch does nothing, those tests skip themselves.
    browser: browser({ chromiumArgs: ['--enable-features=WebMCP'] }),
  },
})
