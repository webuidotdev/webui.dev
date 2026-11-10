// Element tests: Vitest browser mode with Playwright on Chromium, Firefox and WebKit, through
// the shared setup in tooling/test/config.ts (Firefox runs one file at a time so real input
// always reaches the page). Two projects share this config:
// - `native`: current engines as they are;
// - `polyfill`: tooling/test/polyfill-mode.ts removes native APIs first, so the polyfills
//   and fallback paths run.
// From the repository root they are named `elements (native)` and `elements (polyfill)`.
// UI_TEST_BROWSERS=chromium narrows the engines; UI_TEST_TEMPLATE=1 also runs _template.
import { defineConfig } from 'vitest/config'
import { browser, testImports } from '../../tooling/test/config.ts'

export default defineConfig({
  root: import.meta.dirname,
  plugins: [testImports(import.meta.dirname)],
  // Pre-bundled up front: a dependency discovered mid-run makes Vite reload the page ("Vite
  // unexpectedly reloaded a test"). The polyfills are dynamic imports inside @ui/core, which
  // Vite's scan doesn't follow.
  optimizeDeps: {
    include: [
      '@vue/reactivity',
      'axe-core',
      'motion',
      '@dnd-kit/abstract',
      '@dnd-kit/dom',
      '@dnd-kit/dom/sortable',
      '@ui/core > interestfor',
      '@ui/core > dialog-closedby-polyfill',
      '@ui/core > invokers-polyfill/fn',
    ],
  },
  test: {
    name: 'elements',
    include: ['*/**/*.test.ts'],
    exclude: ['**/node_modules/**', ...(process.env.UI_TEST_TEMPLATE ? [] : ['_template/**'])],
    browser: browser(),
    projects: [
      { extends: true, test: { name: 'native', setupFiles: ['../../tooling/test/live-regions.ts'] } },
      { extends: true, test: { name: 'polyfill', setupFiles: ['../../tooling/test/live-regions.ts', '../../tooling/test/polyfill-mode.ts'] } },
    ],
  },
})
