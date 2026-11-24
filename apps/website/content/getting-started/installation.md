---
title: Installation
description: Load webui.dev from a CDN, install it from npm, or add it to a Vite project. Take the whole design system or single files.
order: 2
---

## From a CDN

Two tags load the design system and every element. The autoloader defines each element the first time its tag appears on the page, including tags added later.

```html
<meta name="color-scheme" content="light dark">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/webui.dev@0/dist/css/index.css">
<script type="module" src="https://cdn.jsdelivr.net/npm/webui.dev@0/dist/cdn/autoloader.js"></script>
```

- `@0` follows the latest 0.x release. Pin an exact version, such as `webui.dev@0.1.0`, for production.
- The CDN build bundles Vue, Motion and drag and drop into shared chunks. A chunk loads only when an element on the page needs it.
- The `color-scheme` meta lets the page follow the system's light or dark setting from the first paint.

For older browsers, add the polyfills. They load only what the browser lacks: invoker commands, interest invokers, `<dialog closedby>` and `CloseWatcher`.

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/webui.dev@0/dist/cdn/polyfills.js"></script>
```

## From npm

::tabs{sync="package-manager"}
```sh [npm]
npm install webui.dev
```
```sh [pnpm]
pnpm add webui.dev
```
```sh [yarn]
yarn add webui.dev
```
```sh [bun]
bun add webui.dev
```
::

Then import what you use, once, in your entry module:

```js [main.js]
import 'webui.dev/css'         // the design system
import 'webui.dev/polyfills'   // only what the browser lacks
import 'webui.dev/autoloader'  // defines elements as their tags appear
```

`vue`, `motion` and `@dnd-kit/dom` are regular dependencies of the package, so your bundler shares them with your app instead of shipping them twice.

### Entry points

| Import | What it is |
| --- | --- |
| `webui.dev/css` | The design system in one file |
| `webui.dev/css/*` | Single files: `reset.css`, `tokens.css`, `base.css`, `layouts.css`, `components/<name>.css`, `skins/<tag>.css`, `utilities.css`, `themes/<name>.css` |
| `webui.dev/autoloader` | Defines elements lazily, as their tags appear |
| `webui.dev/all` | Defines every element now |
| `webui.dev/<tag>` | Defines one element, for example `webui.dev/sheet-view` |
| `webui.dev/elements` | The element classes, `tags` and `define()`, without defining anything |
| `webui.dev/polyfills` | Invoker commands, interest invokers, `<dialog closedby>` and `CloseWatcher`, where missing |
| `webui.dev/transitions` | `transition()` and `morph()` on view transitions, with fallbacks |
| `webui.dev/hotkeys` | Activates any element with `aria-keyshortcuts` on its shortcut |
| `webui.dev/tools` | Offers controls with `data-tool-name` to [AI agents](/guides/agents) as tools, and `registerTool()` |
| `webui.dev/nuxt` | The [Nuxt module](/getting-started/nuxt) |
| `webui.dev/jsx`, `webui.dev/vue` | Types for JSX and Vue templates |
| `webui.dev/custom-elements.json` | The Custom Elements Manifest, plus `web-types.json` and VS Code data |

## With Vite

Vite needs no configuration. Import the CSS and the loaders from your entry module, and write HTML as usual:

```js [src/main.js]
import 'webui.dev/css'
import 'webui.dev/polyfills'
import 'webui.dev/autoloader'
```

```html [index.html]
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <title>My app</title>
  <script type="module" src="/src/main.js"></script>
</head>
<body>
  <main>…</main>
</body>
</html>
```

The [starters](/boilerplate/starters) include a Vite flavor with several pages, the boilerplate head and security headers.

## Take only what you need

Every CSS file starts with the same cascade layer statement, so any subset works in any order:

```css
@layer ui.reset, ui.tokens, ui.base, ui.layouts, ui.components, ui.skins, ui.utilities, ui.mechanics;
```

A site that only wants the reset and the tokens:

```css
@import "webui.dev/css/reset.css";
@import "webui.dev/css/tokens.css";
```

Elements work without any of the CSS. Import only `webui.dev/autoloader` (or single elements) to get their behavior and accessibility, then style them yourself. [Headless and styling](/guides/headless-and-styling) covers the hooks elements expose.

## Themes

The design system comes with three themes: default, glass and mono. The CSS already includes default.

::tabs{label="Themes"}
:::tab{label="One theme"}
Load it after the CSS, and it styles the whole page:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/webui.dev@0/dist/css/index.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/webui.dev@0/dist/css/themes/glass.css">
```
:::

:::tab{label="Switch at runtime"}
Load every theme you offer, default last, and pick one with `data-theme` on `<html>` or on any element. A page without `data-theme` gets the theme loaded last.

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/webui.dev@0/dist/css/themes/glass.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/webui.dev@0/dist/css/themes/mono.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/webui.dev@0/dist/css/themes/default.css">

<html lang="en" data-theme="glass">
```
:::
::

[Themes](/design-system/themes) shows each one, and how to make your own.

## Browsers

webui.dev targets the current versions of Chrome, Edge, Firefox and Safari on desktop and mobile, and uses what they share natively. Older engines keep core tasks working through polyfills and fallbacks. The [support policy](/guides/support-policy) lists how each tier is handled.
