# webui.dev

Headless native custom elements and a CSS design system, built on the latest web platform: popover, dialog, invoker commands, interest invokers, anchor positioning, scroll snap, view transitions and customizable select, with conditional polyfills where engines lag. Elements ship behavior, accessibility and gestures; the look comes from optional CSS you can replace.

The only published package is [`webui.dev`](packages/ui). The plan is in [docs/plan.md](docs/plan.md), the element contract in [docs/contracts/element-api.md](docs/contracts/element-api.md) and design decisions in [DESIGN.md](DESIGN.md). Conventions for contributors and agents are in [AGENTS.md](AGENTS.md).

## Workspace

```
packages/
  tokens/     design tokens (DTCG source → CSS variables)
  css/        reset, base, components, skins, layouts
  core/       defineElement(), shared controllers, transitions, hotkeys, tools, polyfills
  elements/   one folder per element (schema, behavior, mechanics CSS, tests); _template to start one
  nuxt/       Nuxt module
  cli/        the `ui` command
  ui/         the published package `webui.dev`: npm and CDN builds, types, metadata
apps/
  website/    webui.dev docs (Nuxt)
  playground/ one page per element for manual QA and end-to-end tests
registry/     patterns and skins for `npx webui.dev add`
starters/     blank, site and app templates
tooling/
  test/       browser test helpers: fixtures, axe, gestures, polyfill mode
  scripts/    manifest, platform features, size budgets, validation, element scaffold
```

Elements are discovered from their folders by the build, the manifest, the autoloader, the playground and the docs. There is no list to edit.

## Commands

Node 24 and pnpm 12.

| Command | What it does |
|---|---|
| `pnpm install` | install, and set up the commit hooks |
| `pnpm build` | build every package; `pnpm build:ui` builds `webui.dev` alone |
| `pnpm dev` | the docs site at https://webui.localhost and the element pages at https://playground.webui.localhost, through [portless](https://github.com/vercel-labs/portless): install it globally; names are in `portless.json`, and the domain follows your proxy's TLD |
| `pnpm dev:playground` · `pnpm dev:website` | the same servers without portless, at http://localhost:5173 and :3000 |
| `pnpm test` | browser tests in Chromium, Firefox and WebKit, native and polyfill mode |
| `pnpm test:chromium` | the same on one engine (also `test:firefox`, `test:webkit`) |
| `pnpm test:polyfill` | element tests with native APIs removed |
| `pnpm test:e2e` | Playwright against the playground, desktop and phones |
| `pnpm lint` · `pnpm typecheck` | oxlint · TypeScript and vue-tsc |
| `pnpm manifest` · `pnpm features` | element metadata · platform feature data, into `tooling/generated/` |
| `pnpm method` · `pnpm method:check` | regenerate the method's entity ids and `docs/roadmap.md` · check the decision data and roadmap (`tooling/method/`, `tooling/roadmap.ts`) |
| `pnpm validate` | check the shipped Custom Elements Manifest against the package |
| `pnpm size` | size budgets on the CDN build |
| `pnpm check:package` | publint and are-the-types-wrong on the packed package |
| `pnpm new:element <tag>` | start an element from the template |

Commits follow [Conventional Commits](https://www.conventionalcommits.org); release-please turns them into releases of `webui.dev`.
