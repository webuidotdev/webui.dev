# @ui/elements

The element sources. One folder per element, named after its tag, with the files the contract lists (docs/contracts/element-api.md §2):

```
<tag>/
  schema.ts        defineElement({...}): the single source of truth
  <Name>.ce.vue    behavior (renderless <script setup lang="ts">)
  mechanics.css    shadow-root mechanics only, imported with ?inline
  index.ts         export { Name }; export default Name; HTMLElementTagNameMap entry
  define.ts        Name.define()
  <tag>.test.ts    Vitest browser-mode tests
  README.md        maintainer notes: anatomy and decisions
  playground.html  the element's playground page (an HTML fragment)
```

Start one with `pnpm new:element <tag>`, which copies [`_template`](_template) (a small disclosure element that shows every file). Folders starting with `_` are never built, published or listed.

## Shared code

An element never imports another element's files (`from '../<tag>/…'`). What several elements need lives in `@ui/core`:

| Need | From `@ui/core` |
|---|---|
| keyboard or pointer, for "keyboard-initiated actions never animate" | `modality()`, `keyboardInitiated()`, `trackModality()`, `useModality()`, `lastPointer()` |
| invokers of a popover host | `invokersOf()`, `kindOf()`, `firstInvoker()`, `watchInvokers()` |
| document-scoped rules (named anchors, author popups) | `setDocumentRule(host, key, declarations, { target? })` |
| the popover host lifecycle (open state, presence, anchoring, aria-expanded) | `usePopoverHost(context, options)`, `setOpeningSource()` |
| menus (the shared model and one menu's behavior) | `menus`, `openers`, `intents`, `openMenu()`, `closeMenu()`, `applyIntent()`, `ownerMenu()`, `rootOf()`, `submenuOf()`, `useMenu(context, options)` |
| a long press before the behavior loads, and keeping a press from light-dismissing | `createLongPress()`, `capturePress()` |
| ElementInternals before mount (states from the class) | `internalsOf(element)` |
| warming a lazy behavior chunk | `ElementClass.preload({ idle: true })` |

## Tests

`vitest.config.ts` runs every `<tag>/*.test.ts` in Chromium, Firefox and WebKit, in two projects:

- `native`: the engines as they are;
- `polyfill`: [`tooling/test/polyfill-mode.ts`](../../tooling/test/polyfill-mode.ts) removes the native APIs we polyfill or work around (invoker commands, interest invokers, `closedby`, CloseWatcher, `moveBefore()`, scroll snap events, element-scoped view transitions, VirtualKeyboard), then loads `webui.dev/polyfills`.

```sh
pnpm --filter @ui/elements test                          # both projects, three engines
UI_TEST_BROWSERS=chromium pnpm --filter @ui/elements test
UI_TEST_TEMPLATE=1 pnpm --filter @ui/elements test       # include _template
```

Helpers, imported as `@ui/test/*`:

| Module | Exports |
|---|---|
| `@ui/test/fixture` | `render(html)` → `{ container, element, query, queryAll, unmount }`, `fixture(html)`, `parseHTML`, `oneEvent`, `nextFrame`; containers are removed after each test |
| `@ui/test/axe` | `expectNoA11yViolations(container)` fails on serious or critical axe violations with a readable report; `a11yViolations` |
| `@ui/test/gestures` | real input through Playwright: `drag`, `swipe` (touch on Chromium), `wheel`, `longPress`, `scrollEnd` |
| `@ui/test/polyfill-mode` | `removed`: the APIs polyfill mode deleted |

Tests never import skins: behavior and accessibility must work without CSS.
