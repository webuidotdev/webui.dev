// Unit tests for the site's pure logic (demo documents, support tiers, navigation). Pages and
// components are checked in browsers against a running site instead.
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { alias: { '#shared': fileURLToPath(new URL('./shared', import.meta.url)) } },
  test: { name: 'website', environment: 'node', include: ['test/**/*.test.ts'] },
})
