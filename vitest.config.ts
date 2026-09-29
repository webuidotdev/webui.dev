// Every Vitest project in the workspace. Each folder owns its setup in its own vitest.config.ts.
//
//   browser mode (Chromium, Firefox, WebKit; UI_TEST_BROWSERS=chromium,webkit narrows them):
//     core                  packages/core: element runtime, controllers, modules
//     tokens                packages/tokens: built tokens (needs its build)
//     css                   packages/css: built CSS (needs its build)
//     elements (native)     packages/elements: every element on current engines
//     elements (polyfill)   packages/elements: the same tests with native APIs removed
//     test-tooling          tooling/test: fixture, axe and gesture helpers
//   Node:
//     cli, nuxt, website    packages/cli, packages/nuxt, apps/website
//   On demand, not listed here (references are per platform):
//     visual                tooling/visual: `pnpm test:visual`
//
// Browser project names end with the engine, for example `core (firefox)`. Examples:
//   pnpm test                                     everything, all engines
//   UI_TEST_BROWSERS=chromium pnpm test           everything, one engine
//   pnpm test --project "elements (polyfill)*"    one project, all its engines
//   pnpm test --project "*(webkit)"               one engine across browser projects
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vitest/config'
import { selectedEngines } from './tooling/test/config.ts'

const root = import.meta.dirname
const projects = [
  'packages/core',
  'packages/tokens',
  'packages/css',
  'packages/elements',
  'packages/cli',
  'packages/nuxt',
  'apps/website',
  'tooling/test',
]

// Fail early on a typo in UI_TEST_BROWSERS, before any project starts a browser.
const engineCount = selectedEngines().length

// Every browser instance (project × engine) adds a SIGTERM listener to this process; more than
// Node's default 10 is expected here, not a leak.
process.setMaxListeners(Math.max(process.getMaxListeners(), projects.length * engineCount + 10))

// A workspace folder with its own Vitest config that isn't listed above would never run.
const onDemand = ['tooling/visual']
const unlisted = ['packages', 'apps', 'tooling']
  .flatMap((group) =>
    readdirSync(join(root, group), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => `${group}/${entry.name}`),
  )
  .filter((dir) => !projects.includes(dir) && !onDemand.includes(dir) && ['ts', 'mts', 'js', 'mjs'].some((ext) => existsSync(join(root, dir, `vitest.config.${ext}`))))
if (unlisted.length) console.warn(`vitest.config.ts: add ${unlisted.join(', ')} to the root projects, or its tests never run from here.`)

export default defineConfig({
  test: {
    passWithNoTests: true,
    projects,
  },
})
