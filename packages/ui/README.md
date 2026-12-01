# webui.dev

A complete web-native UI library: design system, layouts, components, elements, patterns, forms, gestures and WebMCP, in plain HTML. Built on the latest web platform; elements and patterns add behavior, accessibility and gestures to the HTML you write, and the look is yours to change. Docs: https://webui.dev

## Use it from a CDN

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/webui.dev/dist/css/index.css">
<script type="module" src="https://cdn.jsdelivr.net/npm/webui.dev/dist/cdn/autoloader.js"></script>
```

The autoloader defines each element when its tag first appears on the page. Everything it needs (Vue, Motion, drag and drop) loads in shared chunks, only when an element uses it.

## Use it from npm

```sh
npm install webui.dev
```

```js
import 'webui.dev/css'                 // the design system (or pick files from webui.dev/css/*)
import 'webui.dev/sheet-view'          // defines <sheet-view>
import 'webui.dev/autoloader'          // or: define every element lazily as it appears
import 'webui.dev/all'                 // or: define everything now
import 'webui.dev/polyfills'           // conditional polyfills for older engines
```

Side-effect-free classes, for renaming or scoped registries:

```js
import { SheetView, define, tags } from 'webui.dev/elements'

SheetView.define('my-sheet')           // define(tag = 'sheet-view', registry = customElements)
define()                               // every element, skipping tags already defined
```

`vue`, `motion` and `@dnd-kit/dom` are regular dependencies, so your bundler shares them with your app. In development (the `development` export condition) elements warn about invalid markup.

## Entry points

| Import | What it is |
|---|---|
| `webui.dev/<tag>` | defines one element |
| `webui.dev/elements` | element classes, `elements`, `tags`, `define()` |
| `webui.dev/elements/<tag>` | one element class, without defining it |
| `webui.dev/autoloader` · `webui.dev/all` | lazy definition · everything at once |
| `webui.dev/css`, `webui.dev/css/*` | the design system and its files (reset, tokens, base, skins, layouts, `themes/default.css`) |
| `webui.dev/transitions` | `transition()` and `morph()` on view transitions, with fallbacks |
| `webui.dev/hotkeys` | activates elements with `aria-keyshortcuts` |
| `webui.dev/tools` | offers controls with `data-tool-name` to AI agents as tools (WebMCP) |
| `webui.dev/polyfills` | invoker commands, interest invokers, `<dialog closedby>`, CloseWatcher, loaded only when missing |
| `webui.dev/nuxt` | Nuxt module |
| `webui.dev/custom-elements.json` | Custom Elements Manifest (also `tags.json`, `web-types.json`, `vscode.*-custom-data.json`) |
| `webui.dev/jsx` · `webui.dev/vue` | JSX and Vue template types |

## Frameworks and editors

- **Vue:** `compilerOptions.isCustomElement: (tag) => tags.includes(tag)` with `tags` from `webui.dev/elements`; template types with `/// <reference types="webui.dev/vue" />`.
- **Nuxt:** `modules: ['webui.dev/nuxt']` sets all of the above up.
- **React 19, Svelte 5, Angular:** properties and lowercase events work natively; JSX types in `webui.dev/jsx`.
- **VS Code:** add `node_modules/webui.dev/dist/vscode.html-custom-data.json` to `html.customData` and the CSS file to `css.customData`. JetBrains IDEs read `web-types.json` automatically.

## CLI

```sh
npx webui.dev new my-site --template site   # blank · site · app, html · vite · nuxt
npx webui.dev add command-palette           # copy a pattern into your project
```

`new` works offline: the starters ship in the package (`dist/starters`) and always match its version.

MIT license. Copyright (c) 2026 Slava Razum.
