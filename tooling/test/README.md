# Test tooling (`@ui/test`)

Shared helpers for the Vitest browser-mode suites (Chromium, Firefox, WebKit). Element tests import
them as `@ui/test/<file>`. Each file's header comment documents its API; this page says which file
to reach for.

| File | Use it for |
| --- | --- |
| `fixture.ts` | Render HTML into a container that's removed after each test (`render`, `fixture`), `oneEvent`, `nextFrame`. |
| `axe.ts` | `expectNoA11yViolations(container)`, with a readable report. |
| `gestures.ts` | Real input through Playwright: `drag`, `swipe` (touch on Chromium), `wheel`, `longPress`, `scrollEnd`. `vitest/browser` has no `page.mouse`. |
| `media.ts` | `emulateMedia({ reducedMotion, forcedColors, contrast, colorScheme, media })` through Playwright's `page.emulateMedia()`, so CSS and `matchMedia()` both follow it. It resets after each test. |
| `internals.ts` | Read what an element sets through ElementInternals: `roleOf`, `labelOf`, `statesOf`, `hasState`, `ariaOf`, `internalsOf`. Import it before the elements are created. |
| `screenshots.ts` | `screenshot(name, { element })` for ad-hoc visual QA (see below). |
| `polyfill-mode.ts` | Setup file of the `elements (polyfill)` project: removes native APIs, then loads the polyfills. |
| `config.ts`, `commands.ts`, `imports.ts` | Node side: the shared `test.browser` block, the server commands behind the helpers, and the `@ui/test/*` import plugin. |

## Visual QA screenshots

To look at what a test renders, in each engine, without adding a reference image:

```ts
import { screenshot } from '@ui/test/screenshots'

await screenshot('after-drag', { element: sheet })
// tooling/visual/qa/packages/elements/sheet-view/sheet-view.test.ts/after-drag-chromium.png
```

- `tooling/visual/qa/` is gitignored, and it's the only folder the helper writes to. Names must be
  plain file names (letters, digits, `.`, `_`, `-`).
- `page.screenshot()` without a `path` writes next to the test file, into `__screenshots__/`, which
  holds committed references. Use the helper instead for throwaway images.
- Remove the call before committing. Screenshots slow every run, and CI discards them.
- Visual regression with committed references is `tooling/visual` (`pnpm test:visual`).
