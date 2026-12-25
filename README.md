<p align="center">
  <a href="https://webui.dev"><img src=".github/assets/logo.svg" width="80" height="80" alt=""></a>
</p>

<h1 align="center">webui.dev</h1>

<p align="center">
  <b>Feels native. It's just HTML.</b><br>
  A complete UI library: theme, layouts, components, forms, gestures and tools for AI agents.<br>
  11 kB of script, 8 kB of styles, no dependencies.
</p>

```html
<button command="show-popover" commandfor="trip">Trip details</button>

<sheet-view id="trip" popover style="--sheet-detents: 45% 100%">
  <h2>Uno to Naoshima</h2>
  <button class="solid" command="hide-popover" commandfor="trip">Book for ¥600</button>
</sheet-view>
```

This is the whole code of a sheet that follows the finger, stops halfway, closes on Escape and names itself for a screen reader. There is nothing to start and nothing to call.

## Nine kinds of words

| Word            | Says                   | For example                              |
| --------------- | ---------------------- | ---------------------------------------- |
| Tag             | What it is             | `<button>`, `<dialog>`, `<sheet-view>`   |
| Class           | How it looks           | `class="solid danger sm"`                |
| Custom property | How much               | `--hue: 155`, `--sheet-detents: 45% 100%` |
| Attribute       | How it behaves         | `popover`, `sortable`, `full-swipe`      |
| Command         | What a button does     | `command="show-modal" commandfor="pay"`  |
| `part`, `slot`  | Which piece it is      | `part="handle"`, `slot="trailing"`       |
| `:state()`      | How it is now          | `swipe-actions:state(open)`              |
| Event           | What happened          | `reorder`, `detentchange`                |
| `toolname`      | What an agent may do   | `toolname="cancel_order"`                |

## What is inside

- **Look:** theme, base, layout, card, list, navigation, badge, avatar, scroll, page transitions
- **Press:** button, menu, context menu, dialog, tabs, details, hint, commands, hotkeys
- **Type:** field, choice, range, combo box, form
- **Swipe:** sheet, swipe actions, sortable, drag
- **Tell:** toast, progress, sound, agent tools
- **Build:** your own element, polyfills

Each has a page with a live example, its API, its weight and the checks it passed.

## Use it

```js
import 'webui.dev' // or one part: 'webui.dev/sheet-view'
import 'webui.dev/css' // or one part: 'webui.dev/button.css'
```

```html
<body class="ui">
```

It works in the latest Chrome, Edge, Firefox and Safari. Where one of them still lacks `command`, `closedby`, `focusgroup` or `interestfor`, a polyfill from the package loads by itself.

The first version is not on npm yet.

## Work on it

Node 24 and pnpm 12.

| Command      | What it does                                                             |
| ------------ | ------------------------------------------------------------------------ |
| `pnpm build` | Builds `dist` and prints the weight of every module. Fails over budget   |
| `pnpm test`  | Every example and behavior in Chromium. `BROWSERS=firefox,webkit` for more |
| `pnpm check` | Format, lint, types, dead and copied code                                |
| `pnpm site`  | The documentation in `site/out`, from the last build and test results    |

A module is one folder: `src/button` holds its script, styles, test and documentation page. How it is written is in [AGENTS.md](AGENTS.md).

[MIT](LICENSE)
