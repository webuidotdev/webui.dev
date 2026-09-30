# Working in this repository

This repository builds **webui.dev**: headless native custom elements, a CSS design system, patterns, starters and the documentation website. Read these first:

1. `docs/plan.md` for the approved product and engineering plan.
2. `docs/contracts/element-api.md` for how every element is defined, styled, tested and documented.
3. `docs/contracts/tokens.md` for token names, layer order and themes.
4. `DESIGN.md` for design decisions: defaults, motion values, resolved conflicts.

## Conventions

- **Plain UI names.** No brand names in identifiers, files, tokens, CSS layers, events, pattern ids or generated code, neither ours nor third-party ones. The only namespace word is `ui` (`@layer ui.base`, `ui.json`). The brand exists only in the npm package name (`webui.dev`) and the domain.
- **Native first.** Use the platform (popover, dialog, invokers, interest invokers, anchor positioning, scroll snap, scroll-driven animations, view transitions, customizable select, ElementInternals). JS fills only gaps. Before building any web feature, look up its guide with the `modern-web-guidance` skill and check its Baseline status on MDN. Follow the fallbacks the guide requires.
- **Headless elements.** There is no visual CSS in element code. Visual design lives in `packages/css/src/skins/<tag>.css`.
- **Vue** (3.5, `<script setup lang="ts">`) powers element behavior inside our own element class (`@ui/core` `defineElement`). Never use Vue's `defineCustomElement`, `emit` or `shadowRoot: false`.
- **Prefer type inference.** Add an explicit type only when inference can't express intent, with a short `// explicit: <reason>` comment.
  - One known case: a schema `template` that calls `el()` or `slot()` needs an explicit return type, `template: ({ el, slot }): Node[] => [...]`. Both helpers resolve tags through `HTMLElementTagNameMap`, which names the element's own class, so inference loops (an implicit `any` error) until the annotation breaks the cycle.
- **Shared code lives in `@ui/core`.** A helper, controller or module that two elements need goes into `packages/core/src` (with its tests in `packages/core/test`), never into one element's folder for the other to borrow. An element never imports from another element's folder (`../dropdown-menu/…`): it would pull that element's code and state into its own chunk and couple two budgets. Copying a helper "until core has it" is a stopgap to remove, not a pattern.
- **Motion:** `motion` (vanilla), never `motion-v`. **Drag and drop:** `@dnd-kit/dom`, never `@dnd-kit/vue`.
- **Security:** no `innerHTML` with dynamic strings. Build DOM with `document.createElement`. CSS goes through constructable stylesheets, never `<style>` elements, `style` attributes or `cssText` (`docs/contracts/element-api.md` §3.9).
- **CSP:** starters send a strict CSP as response headers. Inline scripts (the color-scheme script, the speculation rules) are allowed by hash, never by keywords such as `'inline-speculation-rules'`, so changing one changes its hash; `npx webui.dev new` and the starter builds recompute them. Details in `DESIGN.md` (Starters, patterns and CSP).
- **Imports inside the monorepo:** internal workspace packages are named `@ui/<name>` (`@ui/core`, `@ui/css`, `@ui/tokens`, `@ui/elements`). The only published package is `packages/ui` (npm name `webui.dev`).
- **Tests:** Vitest 5 browser mode with the Playwright provider, on Chromium, Firefox and WebKit (`UI_TEST_BROWSERS=chromium` narrows them). Tests must not import skins; behavior must work without CSS.
  - `vitest/browser` has no `page.mouse`: drive gestures with `@ui/test/gestures` or `userEvent.dragAndDrop(…, { steps })`.
  - Firefox drops real input to test pages that run in parallel, so it runs one file at a time. Prefer dispatched events unless a test needs trusted input.
  - More in `docs/contracts/element-api.md` §9.
- **Generated sources:** rebuild after editing, and use each build's `--check` mode in CI: the ramp and spring sections of `packages/tokens/src`, the component and skin sections of `packages/css/src/index.css`, `starters/` (from `starters/src`) and `registry/dist`. `dist/` is gitignored; `pnpm build` builds the tokens before the CSS.
- **Commits:** Conventional Commits, checked by commitlint. simple-git-hooks installs the hooks on `pnpm install`; CI sets `SKIP_SIMPLE_GIT_HOOKS`. Don't create summary markdown files unless asked.

## Design quality workflow

Skills live in `~/.claude/skills` and `.claude/skills`:
- **Motion:** apply `emil-design-eng` / `animate` rules. Motion changes are reviewed with `review-animations` and the `motion-reviewer` agent.
- **Sheets, gestures, carousels, sortable:** `apple-design` rules.
- **Visual polish:** `better-ui`, `better-layout`, `better-typography`, `better-colors`, `better-accessibility`, `better-writing`, consolidated by `better-interface`.
- **Mobile:** the `mobile-native` checklist.
- **Stress tests:** `break` (user-invoked) before a wave ships.

Record every deliberate design choice in `DESIGN.md`, so reviews don't re-argue it.
