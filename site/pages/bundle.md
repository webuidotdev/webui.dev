---
group: Guide
title: Bundle
summary: Everything together is {{js}} of script and {{css}} of styles, compressed. This is what it is made of.
---

{{strip}}

## What you ship

| You import | A browser downloads |
| --- | --- |
| `webui.dev` | {{js}}, all behaviors and elements |
| `webui.dev/css` | {{css}}, the whole look |
| `webui.dev/button.css` | {{button.css}}, one part |
| `webui.dev/sheet-view` | {{sheet-view.all}}, one element with all it needs |

There is no runtime under it: no framework, no template engine, no positioning library, no icon set. `dependencies` in package.json is empty. The build fails when the package grows over 12 kB of script or 9 kB of styles.

## Loaded only when missing

{{polyfills}}

A browser that has the API downloads nothing. They are described on [their own page](#polyfills).

## Why it is small

- The browser does the work: scroll snap moves the sheet, `popover` stacks layers, anchor positioning places menus, `:user-invalid` knows when to show an error.
- A look is a class on the browser's own element, so most parts are CSS only.
- CSS ships as it is written. Nothing is repeated for old browsers.
