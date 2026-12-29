# Working in this repository

WebUI is a complete UI library in plain HTML: theme, layouts, components, forms, gestures and agent tools. One package, no dependencies, latest browsers only. The aim is the most result from the least code.

The starting point is the person's hand, not the component: a finger, a cursor, a keyboard, and the moves everybody already loves, like a swipe or hold, slide and let go. Each interactive part works by all three, and its page says how (`touch:`, `cursor:`, `keyboard:`).

## Before you add something

1. **Does the browser do it?** Then it is a line in the documentation, not code. Look the feature up with the `modern-web-guidance` skill and on MDN first.
2. **Does it fit an existing word?** Use the grammar below before you invent an API.
3. **Is it common to most apps, with one clear form?** If not, it is a row in `docs/roadmap.md`.

## Grammar

| Word | Says | Rule |
| --- | --- | --- |
| Tag | What it is | A new element only for what HTML has no element for. `popover` and `<dialog>` stay visible in the author's HTML |
| Class | How it looks | Flat and combinable: `solid danger sm`. `drawer` and `reel tabs` are classes too: what opens, closes and scrolls them is the browser |
| Custom property | How much | Plain CSS properties first: `gap`, not `--gap` |
| Attribute | How it behaves | One word, such as `sortable`. Never changes the look. Follow Open UI when it has a proposal |
| `command`, `commandfor`, `interestfor` | What a button does | Every gesture has a button that does the same |
| `part`, `slot` | Which piece it is | No API that takes only one nested element |
| `:state()`, native pseudo-classes, `aria-*` | How it is now | |
| Event | What happened | Bubbles, facts in `detail` |
| `toolname` | What an agent may do | The agent presses the same button as a person |

Every attribute of ours on a native tag has a second spelling that is valid HTML: `data-sortable` is `sortable`. `read()` and `either()` from `src/build/attribute.ts` know both, and the list of our words is there. The documentation shows the short one. Any other `data-*` belongs to the app, and the library never reads or writes it.

Every word says in its page what it means by default, what else it can be, what the author can set and what it doesn't go with: `default:`, `values:`, `yours:`, `clash:`. When only one value works, the library sets it.

## Code

- **One address.** `src/swipe/drawer.ts` is `import 'webui.dev/swipe/drawer'` and the page `webui.dev/swipe/drawer`. In HTML it is one word: `<dialog class="drawer">`, `<ol sortable>`, `<swipe-actions>`. When the markup says it already, there is no word: `src/hold/menu.ts` works on any row with a menu button. The folder is the move, the file is what it moves. A page under `/docs` is the only one that can't be imported.
- **Moves and the rest.** `point`, `press`, `hold`, `swipe`, `drag` and `pinch` are moves: what a hand does with things. What has a value that a form sends is `input`, also when it is dragged. Then `look` for CSS alone, `feedback` for what the app says back, and `build`.
- **A module is its files.** `src/<group>/<name>.{ts,css,md,test.ts}` lie together, because they change together. The build, the tests and the site find them by themselves. Add one line to `src/<group>.ts`, to `src/<group>.css`, and the name to `pages:` in `src/<group>.md`; the site doesn't build without the last one.
- **One engine.** Every hold, slide, drag and throw goes through `src/build/gesture.ts`. Scrolling is the browser's own.
- **A part works alone.** Someone imports only `webui.dev/press/menu`, or loads two copies on one page. `attribute()` and `UIElement` see to both. A listener on the document asks `first(name)` from `src/build/polyfill.ts` before it starts.
- **Plain classes.** `class SwipeActions extends UIElement`, native callbacks, `static formAssociated = true`. No mixins, wrappers or template language. Behavior for any element is `attribute(name, connect)`.
- **Laconic, current TypeScript.** Types are inferred where they can be. Every listener ends with an `AbortSignal`. No code for old browsers or old versions of ourselves.
- **CSS as written.** One layer, `@layer ui`, selectors in `:where()`, so any CSS of the author wins. Logical properties only. Nothing outside `.ui` changes. No values that the author can't override.
- **Theme inputs** (`--hue`, `--radius`, …) are read with fallbacks and never declared, so a nested `.ui` is a new theme.
- **No words of ours.** Visible and spoken text comes from the author or the browser.
- **No `innerHTML`** with text that isn't in the source.
- **Comments say why,** in a full sentence, or are not there.

## Look

White porcelain in the light of a window: keys with a hint of volume, wide soft shadows, one accent color. No outlines or rings for depth, no white glow, no dark inner edges. Body text 15 px or more, code 13.5 px or more. One thing in focus, no walls of text, no capital-letter headings.

## Documentation

`<name>.md` is the page. Its address is the heading, `for:` is what a person wants when they need it, `is:` is what it is in the page, and `also:` is what others call it, for the search. Its picture with the move is in `site/scenes.ts`. It opens with a live example, then a table of the API, then only what the example can't show. Name real things: a ferry ticket, a photo, a person. Examples run as tests, so copy from them safely.

## Quality

`docs/quality.md` lists the promises, and each one has a test. A new module needs a test for its keyboard and for each behavior in its table. A test that fails is fixed, never skipped.

The budget for script and styles is in `site/bundle.ts`. A polyfill is a separate file and loads only when the API is missing.

Run `pnpm check`, `pnpm build`, `pnpm test` before a commit. `pnpm site` builds the site, `pnpm serve` opens it by the same rules as in production (`site/vercel.json`): one address answers a person with the page, a script tag with the script, a stylesheet link with the styles and an agent with Markdown. `pnpm visit` opens every built page as a slow phone and measures Core Web Vitals, accessibility and errors. Commits follow Conventional Commits. A change that a user of the library can notice gets a line in `CHANGELOG.md`.

A machine with its own Chromium names it in `CHROMIUM_PATH`.
