# website

webui.dev: the docs, demos and registry. Nuxt 4, Nuxt Content 3 (native SQLite), and the site's own Nuxt module (`@ui/nuxt`), so it runs on the design system it documents.

```sh
pnpm build:ui                    # the CSS and the element bundles the demos load (optional, see below)
cd apps/website && portless      # https://webui.localhost (or `pnpm dev` at the root for the playground too)
pnpm dev:website                 # http://localhost:3000, without portless
pnpm --filter website build      # .output/, with every page prerendered
pnpm --filter website generate   # the same site as static files
pnpm --filter website test       # demo documents, support tiers, navigation, showcase
pnpm --filter website typecheck
```

## Inputs

The site reads what other packages build and never writes to them. Anything missing is left out with a warning in the terminal and a notice on the page.

| Input | From | Used for |
| --- | --- | --- |
| `/ui/css/*` | `packages/ui/dist/css`, else `packages/css/dist` | Demo frames |
| `/ui/cdn/*` | `packages/ui/dist/cdn` (`pnpm build:ui`) | Autoloader and polyfills in demo frames |
| Custom Elements Manifest, tags, features | `tooling/generated` (`pnpm metadata`) | `::api`, `::anatomy`, `::tiers`, element pages, Vue's custom element list |
| Registry | `registry/dist/r` (`node registry/scripts/build.mjs`) | `/r/*.json`, `/demos/<name>`, pattern pages (which fall back to `registry/items`) |
| Tokens | `packages/tokens/dist` | `::tokens` |

`UI_GENERATED_DIR=/path` points the element pages and the API routes at another metadata folder, such as a sample manifest. The Nuxt module still takes Vue's tag list from `tooling/generated`.

Element and pattern pages are generated when the server starts. In development it restarts by itself when `custom-elements.json` is regenerated or the registry is rebuilt (`registry/dist/r/index.json`). Demo frames that loaded during the restart report their failed files to the page, which loads them again once `/ui/cdn` answers (`useDemoRecovery`).

## Content

| Collection | Source | Route |
| --- | --- | --- |
| `docs` | `content/**/*.md`, except the folders below and `_*.md` drafts | `/<path>` |
| `elements` | `content/elements/<tag>.md`; an element in the manifest without one gets a generated reference | `/elements/<tag>` |
| `patterns` | Generated from each registry pattern; `content/patterns/<name>.md` replaces it and inherits the registry fields it leaves out | `/patterns/<name>` |
| `snippets` | `content/snippets/*.md`: highlighted code for Vue pages | none |

Docs front-matter: `title`, `description`, `order` (position in its sidebar group), `navTitle`, `badge`, `toc`. The sidebar groups pages by folder: `getting-started`, `guides`, `design-system`, `boilerplate`, and top-level pages under "Project".

An element page follows `docs/contracts/element-api.md` §10; copy `content/elements/_template.md`.

## Markdown components

| Component | Use |
| --- | --- |
| `::demo{title device height fit align padding theme scheme dir hide-code pattern}` | A live example from the `html`, `css` and `js` blocks inside it, in its own document (a same-origin frame) with device sizes, light and dark, themes, RTL and reduced motion. On desktop the frame grows with its content; `fit="viewport"` makes it a window of `height` that scrolls, for fixed overlays and scroll effects. Forms stay on the page: a submit that the demo's script doesn't handle shows a "Submitted" status instead of navigating the frame |
| `::element-showcase{limit level}` | The flagship elements, live: the first `::demo` of each element page in a frame, with a link to the page (home page and element index) |
| `::device-frame{device}` | A phone or tablet frame around any content |
| `::api{tag}` | Attributes, properties, methods, events, commands, states, parts, CSS properties, timelines and slots from the manifest; a table whose entries have no descriptions drops its Description column |
| `::anatomy{tag}` | Annotated HTML (a code block inside) and the element's parts |
| `::tiers{features \| tag \| pattern \| context}` | Platform features with Baseline status, support tier, browser versions and fallback notes. On an element or pattern page (or with `context`), that page's own notes replace the generic ones (`contextNotes` in `shared/tiers.ts`); the parts of anchor positioning share one row (`featureGroups`) |
| `::tier-legend`, `:tier-badge{tier}` | The six support tiers |
| `::keyboard-map` | Keys and what they do (`keys:` in YAML) |
| `::props-table{name caption}` | A reference table (`rows:` in YAML) |
| `::callout{tone title}` | A note: info, tip, success, warning or danger |
| `::steps` | Numbered steps, one per `###` heading |
| `::tabs{sync label}` | Code blocks labelled by file name (`sh [pnpm]`), or `:::tab{label}` panels; `sync` remembers the choice across pages |
| `::card-grid` with `:link-card{title to icon description}` | Links as cards |
| `::pattern-grid{category limit level}`, `:pattern-card{name}` | Patterns with live previews |
| `::annotated{tier source href feature}` | A line of code (`#code` slot) with its explanation |
| `::tokens{kind prefix}` | Live design tokens: ramps, colors, roles, type, space, radius, shadow, easing, duration, list |
| `::theme-preview` | The same controls in every theme and scheme |

Code blocks take a file name (`` ```js [main.js] ``) and get a copy button. Highlighting uses a theme whose colors are CSS variables (`shared/code-theme.ts`, `app/assets/css/code.css`), so code follows the theme and the color scheme.

## Routes

- `/r/index.json`, `/r/<name>.json`: the registry, for `npx webui.dev add` (CORS open).
- `/demos/<name>`: a pattern's demo as a standalone page, for previews.
- `/api/search.json`: the search index, loaded when search opens.
- `/sitemap.xml`.
