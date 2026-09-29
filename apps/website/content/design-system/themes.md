---
title: Themes
description: Three themes, each in light and dark. Apply one to the page, switch between them at runtime, or give any element its own.
order: 3
---

A theme changes the system tokens, the accent and neutral hues, the materials and the radii. Components and skins read only system tokens, so a theme restyles everything at once. Each theme also works in both color schemes, with increased contrast and in forced colors.

::theme-preview
::

## Default

Calm neutrals with a slightly cool hue, and one expressive blue-violet accent. Surfaces get their edge from a shadow used as a border. Its values are also the base values in `tokens.css`.

## Glass

Translucent, layered materials: bars, popovers and sheets blur and saturate what's behind them, with a bright top edge. Radii are larger, and content fades out under sticky bars instead of meeting a border. Materials turn opaque when people ask for reduced transparency or more contrast, and they're measured to keep text readable over any content.

## Mono

Pure neutrals and a neutral accent: near-black fills in light mode, near-white fills with dark text in dark mode. Secondary text is darker, borders are crisper, shadows flatter and radii tighter. It's the high-contrast theme, without giving up a hue for status colors.

## Apply a theme

Load a theme file after the design system to apply it to the whole page:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/webui.dev@0/dist/css/index.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/webui.dev@0/dist/css/themes/glass.css">
```

To switch at runtime, load every theme you offer and set `data-theme` on `<html>`. Load `default.css` last, so a page without `data-theme` gets it:

```html
<link rel="stylesheet" href="…/css/themes/glass.css">
<link rel="stylesheet" href="…/css/themes/mono.css">
<link rel="stylesheet" href="…/css/themes/default.css">
```

```js
document.documentElement.dataset.theme = 'glass'
```

## Themes on any element

`data-theme` works on any element, and themes nest. A card can preview another theme without touching the page:

::demo{title="A theme island"}
```html
<div data-layout="cluster">
  <article class="card" style="max-inline-size: 16rem">
    <h3>Page theme</h3>
    <p>Follows whatever the page uses.</p>
    <button type="button" data-variant="solid">Continue</button>
  </article>
  <article class="card" data-theme="mono" style="max-inline-size: 16rem">
    <h3>Mono island</h3>
    <p><code>data-theme="mono"</code> on this card only.</p>
    <button type="button" data-variant="solid">Continue</button>
  </article>
</div>
```
::

## Light and dark

One mechanism covers both schemes: `color-scheme` and `light-dark()`. Nothing is duplicated in a dark stylesheet, and native controls, scrollbars and the page canvas switch with the tokens.

- By default the page follows the system: `<meta name="color-scheme" content="light dark">`.
- Pin a scheme for the page by changing the meta tag to `light` or `dark`. The [boilerplate](/boilerplate) does it before the first paint, from a stored choice.
- Pin a scheme for a region with `data-color-scheme`, for a code sample or a media player:

::demo{title="Scheme islands"}
```html
<div data-layout="switcher" style="--threshold: 28rem">
  <section class="card" data-color-scheme="light">
    <h3>Always light</h3>
    <label class="switch-row">Notifications <input type="checkbox" role="switch" checked></label>
  </section>
  <section class="card" data-color-scheme="dark">
    <h3>Always dark</h3>
    <label class="switch-row">Notifications <input type="checkbox" role="switch" checked></label>
  </section>
</div>
```
::

A light-or-dark toggle should offer two states, not three: follow the system, or pin the opposite. Choosing the scheme the system already has goes back to following it. The button in this site's header works that way.

## Switch without smearing

Changing the theme or scheme recolors everything at once, and running transitions would smear it. Set `data-transitions="none"` on `<html>` for the switch:

```js
function switchTheme(name) {
  const root = document.documentElement
  root.dataset.transitions = 'none'
  root.dataset.theme = name
  requestAnimationFrame(() => requestAnimationFrame(() => delete root.dataset.transitions))
}
```

## Preferences every theme honors

| Preference | What changes |
| --- | --- |
| `prefers-contrast: more` | Text, borders and fills move at least 15 lightness points from their backgrounds; materials turn opaque |
| `forced-colors: active` | Tokens map to system colors; fills use `ButtonFace` with `ButtonText` labels, selection and focus use `Highlight` |
| `prefers-reduced-transparency: reduce` | Materials turn opaque and backdrop blur goes to zero |
| `prefers-reduced-motion: reduce` | Entrance scales become 1, stagger stops, the release spring loses its bounce |

## Your own theme

Start from the accent: set `--accent-hue` and `--accent-chroma`, and the gray hue and chroma if you like. [Tokens](/design-system/tokens#make-a-brand-theme) shows the details and the contrast check. For a full theme, override system tokens under your own `data-theme` value, in `@layer ui.tokens`, and declare every token you change for both schemes with `light-dark()`.
