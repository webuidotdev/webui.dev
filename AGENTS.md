# Working in this repository

WebUI is a complete UI library in plain HTML: theme, layouts, components, forms, gestures and agent tools. One package, no dependencies, latest browsers only. The aim is the most result from the least code.

## Before you add something

1. **Does the browser do it?** Then it is a line in the documentation, not code. Look the feature up with the `modern-web-guidance` skill and on MDN first.
2. **Does it fit an existing word?** Use the grammar below before you invent an API.
3. **Is it common to most apps, with one clear form?** If not, it is a row in `site/pages/roadmap.md`.

## Grammar

| Word | Says | Rule |
| --- | --- | --- |
| Tag | What it is | A new element only for a new role or a new gesture. `popover` and `<dialog>` stay visible in the author's HTML |
| Class | How it looks | Flat and combinable: `solid danger sm`. Never changes behavior |
| Custom property | How much | Plain CSS properties first: `gap`, not `--gap` |
| Attribute | How it behaves | Never changes the look. Follow Open UI when it has a proposal |
| `command`, `commandfor`, `interestfor` | What a button does | Every gesture has a button that does the same |
| `part`, `slot` | Which piece it is | No API that takes only one nested element |
| `:state()`, native pseudo-classes, `aria-*` | How it is now | |
| Event | What happened | Bubbles, facts in `detail` |
| `toolname` | What an agent may do | The agent presses the same button as a person |

`data-*` belongs to the app. The library never reads or writes it.

## Code

- **A module is a folder.** `src/<name>/<name>.{ts,css,md,test.ts}`. What changes together lies together. The build, the tests and the site find the folder by themselves; a script or a style that belongs in the whole bundle is one line in `src/webui.ts` or `src/webui.css`.
- **Plain classes.** `class SheetView extends UIElement`, native callbacks, `static formAssociated = true`. No mixins, wrappers or template language. Behavior for any element is `attribute(name, connect)`.
- **Laconic, current TypeScript.** Types are inferred where they can be. Every listener ends with an `AbortSignal`. No code for old browsers or old versions of ourselves.
- **CSS as written.** One layer, `@layer ui`, selectors in `:where()`, so any CSS of the author wins. Logical properties only. Nothing outside `.ui` changes. No values that the author can't override.
- **Theme inputs** (`--hue`, `--radius`, …) are read with fallbacks and never declared, so a nested `.ui` is a new theme.
- **No words of ours.** Visible and spoken text comes from the author or the browser.
- **No `innerHTML`** with text that isn't in the source.
- **Comments say why,** in a full sentence, or are not there.

## Look

Light from above: raised keys, sunken tracks, soft layered shadows. No outlines or rings for depth, no white glow. Body text 15 px or more, code 13.5 px or more. One thing in focus, no walls of text, no capital-letter headings.

## Documentation

`<name>.md` is the page. It opens with a live example, then a table of the API, then only what the example can't show. Name real things: a ferry ticket, a photo, a person. Examples run as tests, so copy from them safely.

## Quality

`site/pages/quality.md` lists the promises, and each one has a test. A new module needs a test for its keyboard and for each behavior in its table. A test that fails is fixed, never skipped.

Budgets: 12 kB of script, 9 kB of styles, compressed. A polyfill is a separate file and loads only when the API is missing.

Run `pnpm check`, `pnpm build`, `pnpm test` before a commit. Commits follow Conventional Commits.

A machine with its own Chromium names it in `CHROMIUM_PATH`.
