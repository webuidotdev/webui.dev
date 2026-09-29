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
- **Motion:** `motion` (vanilla), never `motion-v`. **Drag and drop:** `@dnd-kit/dom`, never `@dnd-kit/vue`.
- **Security:** no `innerHTML` with dynamic strings. Build DOM with `document.createElement`. CSS goes through constructable stylesheets.
- **Imports inside the monorepo:** internal workspace packages are named `@ui/<name>` (`@ui/core`, `@ui/css`, `@ui/tokens`, `@ui/elements`). The only published package is `packages/ui` (npm name `webui.dev`).
- **Tests:** Vitest 5 browser mode with the Playwright provider. Tests must not import skins; behavior must work without CSS.
- **Commits:** Conventional Commits. Don't create summary markdown files unless asked.

## Design quality workflow

Skills live in `~/.claude/skills` and `.claude/skills`:
- **Motion:** apply `emil-design-eng` / `animate` rules. Motion changes are reviewed with `review-animations` and the `motion-reviewer` agent.
- **Sheets, gestures, carousels, sortable:** `apple-design` rules.
- **Visual polish:** `better-ui`, `better-layout`, `better-typography`, `better-colors`, `better-accessibility`, `better-writing`, consolidated by `better-interface`.
- **Mobile:** the `mobile-native` checklist.
- **Stress tests:** `break` (user-invoked) before a wave ships.

Record every deliberate design choice in `DESIGN.md`, so reviews don't re-argue it.
