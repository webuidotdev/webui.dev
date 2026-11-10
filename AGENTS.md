# Working in this repository

This repository builds **webui.dev**: headless native custom elements, a CSS design system, patterns, starters and the documentation website. The first release is **v1 Core**: principles, the method, basic primitives, the CSS framework, distribution and the docs to use them. Everything larger is on the roadmap. Read these first:

1. `docs/plan.md`: the approved product and engineering plan (v1 Core phases in §9.1).
2. `docs/method/`: how to choose and compose UI from first principles (the ten jobs, surfaces, the design flow). Every element, pattern and CSS page derives its "When to use" from it.
3. `docs/contracts/architecture.md`: which entity a piece becomes (token, CSS component, controller, element, capability element, module, pattern, theme recipe, starter), and how entities compose.
4. `docs/contracts/element-api.md`: how every element is defined, styled, tested and documented.
5. `docs/contracts/tokens.md`: token names, layer order and themes.
6. `DESIGN.md`: design decisions (defaults, motion values, resolved conflicts, size budgets).

## Conventions

- **Plain UI names.** No brand names in identifiers, files, tokens, CSS layers, events, pattern ids or generated code, neither ours nor third-party ones. The only namespace word is `ui` (`@layer ui.base`, `ui.json`). The brand exists only in the npm package name (`webui.dev`) and the domain.
- **Native first.** Use the platform (popover, dialog, invokers, interest invokers, anchor positioning, scroll snap, scroll-driven animations, view transitions, customizable select, ElementInternals). JS fills only gaps. Before building any web feature, look up its guide with the `modern-web-guidance` skill and check its Baseline status on MDN. Follow the fallbacks the guide requires.
- **Headless elements.** There is no visual CSS in element code. Visual design lives in `packages/css/src/skins/<tag>.css`.
- **Element engine.** Our own element class (`@ui/core` `defineElement`) owns every element. Behavior uses Vue's **reactivity only** (`@vue/reactivity`: refs, computed, watch, effect scopes), not its renderer: no element renders a template. The engine is moving from renderless `<Name>.ce.vue` files to `behavior.ts` modules built from controllers (`docs/plan.md` §3.4, `docs/decisions/engine.md`).
  - Public controllers follow Lit's `ReactiveController` protocol, so they also work in authors' own elements (the `ControllerHost` mixin) and in Lit apps.
  - Never use Vue's `defineCustomElement`, `emit` or `shadowRoot: false`.
  - Vue as a framework is for the website only.
- **Method data with every entity.** A new element, pattern, CSS component, public controller or module gets rules in `tooling/method/jobs/` that choose it, or an entry in `tooling/method/coverage.ts` until its slice writes them. Run `pnpm method` after adding or renaming one; `pnpm method:check` must pass.
- **The roadmap is one file.** Anything planned and not built lives in `tooling/roadmap.ts` (status `v1`, `next`, `later` or `watching`). Never only in prose or an issue. A rule that recommends a planned item refers to it as `planned('<id>')`, and the item names a `fallback` to use today. When it ships, remove the entry and point the rules at the new entity.
- **Prefer type inference.** Add an explicit type only when inference can't express intent, with a short `// explicit: <reason>` comment. Schema templates need none: `el()` returns a plain `HTMLElement` (`packages/core/src/types.ts`).
- **Shared code lives in `@ui/core`.** A helper, controller or module that two elements need goes into `packages/core/src` (with its tests in `packages/core/test`), never into one element's folder for the other to borrow. An element never imports from another element's folder (`../dropdown-menu/…`): it would pull that element's code and state into its own chunk and couple two budgets. Copying a helper "until core has it" is a stopgap to remove, not a pattern.
- **Motion:** `motion` (vanilla; today only `spring`, `scroll` and the generator helpers), never `motion-v`. **Drag and drop:** `@dnd-kit/dom`, never `@dnd-kit/vue`.
- **Tooling, UnJS first.** Reach for an UnJS package (nypm, citty, consola, std-env, confbox, pathe, defu, …) before hand-rolling a utility. The CLI bundles them, so `npx webui.dev` still installs nothing.
- **Dev servers** run through portless: `pnpm dev`, with names in `portless.json`. Servers read the `PORT` and `HOST` it passes.
- **Strings:** no visible or announced English in element code. Read `useStrings()` with defaults from `@ui/core/strings/en/<tag>`, add each new key to every complete pack in `packages/core/src/strings/packs/` (`docs/contracts/element-api.md` §7).
- **Security:** no `innerHTML` with dynamic strings. Build DOM with `document.createElement`. CSS goes through constructable stylesheets, never `<style>` elements, `style` attributes or `cssText` (`docs/contracts/element-api.md` §3.9).
- **CSP:** starters send a strict CSP as response headers. Inline scripts (the color-scheme script, the speculation rules) are allowed by hash, never by keywords such as `'inline-speculation-rules'`, so changing one changes its hash; `npx webui.dev new` and the starter builds recompute them. Details in `DESIGN.md` (Starters, patterns and CSP).
- **Imports inside the monorepo:** internal workspace packages are named `@ui/<name>` (`@ui/core`, `@ui/css`, `@ui/tokens`, `@ui/elements`, `@ui/method`). The only published package is `packages/ui` (npm name `webui.dev`).
- **Tests:** Vitest 5 browser mode with the Playwright provider, on Chromium, Firefox and WebKit (`UI_TEST_BROWSERS=chromium` narrows them). Tests must not import skins; behavior must work without CSS.
  - `vitest/browser` has no `page.mouse`: drive gestures with `@ui/test/gestures` or `userEvent.dragAndDrop(…, { steps })`.
  - Firefox drops real input to test pages that run in parallel, so it runs one file at a time. Prefer dispatched events unless a test needs trusted input.
  - More in `docs/contracts/element-api.md` §9.
- **Generated sources:** rebuild after editing, and use each build's `--check` mode in CI. They are:
  - the ramp and spring sections of `packages/tokens/src`;
  - the component and skin sections of `packages/css/src/index.css`;
  - `starters/` (from `starters/src`) and `registry/dist`;
  - the method ids and `docs/roadmap.md` (`pnpm method`).

  `dist/` is gitignored; `pnpm build` builds the tokens before the CSS.
- **Commits:** Conventional Commits, checked by commitlint. simple-git-hooks installs the hooks on `pnpm install`; CI sets `SKIP_SIMPLE_GIT_HOOKS`. Don't create summary markdown files unless asked.

## Design quality workflow

Skills live in `~/.claude/skills` and `.claude/skills`:
- **Motion:** apply the `emil-design-eng` and `animate` rules. Motion changes are reviewed with `review-animations` and the `motion-reviewer` agent.
- **Sheets, gestures, carousels, sortable:** the `apple-design` rules.
- **Visual polish:** `better-ui`, `better-layout`, `better-typography`, `better-colors`, `better-accessibility` and `better-writing`, consolidated by `better-interface`. Use `interface-review` on a diff.
- **The website's own pages:** `design-taste-frontend`.
- **Mobile:** the `mobile-native` checklist.
- **Stress tests:** `break` (user-invoked) before a phase ships.

Record every deliberate design choice in `DESIGN.md`, so reviews don't re-argue it.
