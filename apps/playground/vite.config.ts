// Playground: a Vite multi-page app with one page per element, discovered from
// packages/elements/*/playground.html, served at /elements/<tag>/. Elements and @ui/css load
// from source, so edits show up immediately. Playwright e2e runs against it.
// UI_PLAYGROUND_TEMPLATE=1 adds the template element's page.
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { testImports } from '../../tooling/test/imports.ts'
import { pages } from './pages.ts'

export default defineConfig({
  plugins: [vue(), pages({ template: Boolean(process.env.UI_PLAYGROUND_TEMPLATE) }), testImports(import.meta.dirname)],
  server: { port: 5173 },
  preview: { port: 4173 },
  build: { target: 'es2024' },
})
