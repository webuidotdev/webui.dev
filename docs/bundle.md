---
title: Bundle
summary: Everything together is {{js}} of script and {{css}} of styles, compressed. This is what it is made of.
for: See what it weighs, and why
also: size, weight
---

{{strip}}

## What you ship

| You import | A browser downloads |
| --- | --- |
| `webui.dev` | {{js}}, every behavior and element |
| `webui.dev/index.css` | {{css}}, the whole look |
| `webui.dev/press/button.css` | {{press/button.css}}, one look |
| `webui.dev/swipe/actions` | {{swipe/actions.all}}, one element with all it needs |

There is no runtime under it: no framework, no template engine, no positioning library, no icon set. `dependencies` in package.json is empty. The build fails when the package grows over {{budget.js}} of script or {{budget.css}} of styles.

## Loaded only when missing

{{polyfills}}

A browser that has the API downloads nothing. We wrote these too, and they are described on [their own page](/build/polyfill).

[Sound](/feedback/sound) works the same way: {{feedback/sound/player.js}} of script and {{feedback/sound/recordings.js}} of recordings, and only on a page that has a volume.

## Why it is small

- The browser does the work: scroll snap moves the drawer, `popover` stacks layers, anchor positioning places menus, `:user-invalid` knows when to show an error.
- Swiping, holding, dragging and pinching share one [engine](/build/gesture) of {{build/gesture.js}}.
- A look is a class on the browser's own element, so most parts are CSS only.
- CSS ships as it is written. Nothing is repeated for old browsers.
