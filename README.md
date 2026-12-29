<p align="center">
  <a href="https://webui.dev"><img src=".github/assets/logo.svg" width="80" height="80" alt=""></a>
</p>

<h1 align="center">webui.dev</h1>

<p align="center">
  <b>Web apps that feel native, in plain HTML.</b><br>
  A complete UI library, made for a finger, a cursor and a keyboard alike.<br>
  20 kB of script, 12 kB of styles, no dependencies.
</p>

```html
<button command="show-popover" commandfor="trip">Trip details</button>

<div id="trip" popover class="drawer" style="--drawer-stop: 11rem">
  <h2>Uno to Naoshima</h2>
  <button class="solid" command="hide-popover" commandfor="trip">Book for ¥600</button>
</div>
```

This is the whole code of a drawer that follows the finger, stops on its way up, closes on Escape and names itself for a screen reader. There is nothing to start and nothing to call.

![The home page of webui.dev](.github/assets/social-preview.png)

## One address for everything

| | |
| --- | --- |
| Page | [webui.dev/swipe/drawer](https://webui.dev/swipe/drawer) |
| Import | `import 'webui.dev/swipe/drawer'` |
| File | [`src/swipe/drawer.ts`](src/swipe/drawer.ts) |
| In HTML | `<dialog class="drawer">` |

Leave off the end and you get more: `webui.dev/swipe` is every swipe, `webui.dev` is everything.

The first six are moves, what a hand does with things on the screen. Then comes what has a value and goes into a form, what it looks like, what it answers, and how to make your own.

- **point** hint
- **press** button, menu, dialog, details, tree, grid, command, keys, tool
- **hold** menu, select, confirm
- **swipe** drawer, actions, reel, toast, feed
- **drag** sort, panes
- **pinch** zoom
- **input** field, choice, range, combo, file, form
- **look** theme, base, layout, card, list, nav, avatar, scroll, pages
- **feedback** progress, badge, sound
- **build** element, attribute, signal, gesture, polyfill, react, check
- **docs** [use](docs/use.md), [controls](docs/controls.md), [access](docs/access.md), [grammar](docs/grammar.md), [design](docs/design.md), [bundle](docs/bundle.md), [quality](docs/quality.md), [roadmap](docs/roadmap.md)

Each has a page with a live example, how it works by touch, cursor and keyboard, its weight, and the checks it passed.

## Use it

```html
<script type="module" src="https://webui.dev"></script>
<link rel="stylesheet" href="https://webui.dev">

<body class="ui">
```

The address knows who is asking: a script tag gets the script, a stylesheet link the styles, a person the page. It is always the newest build, so it is for trying things out. With a bundler, from the first release on npm:

```js
import 'webui.dev' // or one part: 'webui.dev/swipe/drawer'
import 'webui.dev/index.css' // or one part: 'webui.dev/swipe/drawer.css'
```

It works in the latest Chrome, Edge, Firefox and Safari. Where one of them still lacks `command`, `closedby`, `focusgroup` or `interestfor`, a polyfill from the package loads by itself, also when you import only one part.

[In your project](docs/use.md) shows React, Vue, Svelte, pages made on a server, and how to stay on one version.

## Work on it

Node 24 and pnpm 12.

| Command      | What it does                                                             |
| ------------ | ------------------------------------------------------------------------ |
| `pnpm build` | Builds `dist` and prints the weight of every module. Fails over budget   |
| `pnpm test`  | Every example and behavior in Chromium. `BROWSERS=firefox,webkit` for more |
| `pnpm check` | Format, lint, types, dead and copied code                                |
| `pnpm site`  | The site in `site/out`, from the last build and test results             |
| `pnpm serve` | Opens it on http://localhost:4000                                        |

A module is four files side by side: script, styles, test and page, such as `src/press/button.*`. How they are written is in [AGENTS.md](AGENTS.md).

## Release it

- **The site** is static: `pnpm build && pnpm test && pnpm site` fills `site/out`, and Vercel serves it by the rules in `site/vercel.json`.
- **The package** goes to npm when a tag such as `v0.1.0-alpha.1` is pushed, if it is the version in `package.json`. [release.yml](.github/workflows/release.yml) runs every check first.
- **[The changelog](CHANGELOG.md)** gets a line with every change that a user of the library can notice.

[MIT](LICENSE)
