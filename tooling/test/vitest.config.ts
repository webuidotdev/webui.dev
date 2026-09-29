// Self-tests for the test tooling (fixtures, axe report, gesture commands) on all engines.
import { defineConfig } from 'vitest/config'
import { browser, testImports } from './config.ts'

export default defineConfig({
  plugins: [testImports(import.meta.dirname)],
  optimizeDeps: { include: ['axe-core'] },
  test: {
    name: 'test-tooling',
    include: ['*.test.ts'],
    browser: browser(),
  },
})
