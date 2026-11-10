---
title: Themes
description: One neutral look and three recipes, each in light and dark. Apply one to the page, switch between them at runtime, or give any element its own.
order: 3
---

A theme changes the system tokens, the accent and neutral hues, the materials, the depth tokens and the radii. Components and skins read only system tokens, so a theme restyles everything at once. Each theme also works in both color schemes, with increased contrast and in forced colors.

::theme-preview
::

## Default

Calm neutrals with a slightly cool hue, and one expressive blue-violet accent. Surfaces get their edge from a shadow used as a border. Its values are also the base values in `tokens.css`.

## Flat

No elevation in the page. Surfaces separate by a plain 1px ring and their tone, and only floating layers (menus, popovers, dialogs) keep a faint shadow, so they still read above the content.

## Depth

Convex controls and cards: a light 1px inset along the top, a dark one along the bottom, and a sheen of the same hue that is lighter at the top. Fields, tracks, wells and pressed buttons are concave, the same pairing reversed. The insets stay sharp and weaker in dark mode, and every control keeps a real 1px border, so its edge survives forced colors, where shadows and gradients go.

## Mono

Pure neutrals, so color appears only in the accent and the status fills. Secondary text is darker, borders are crisper, shadows flatter and radii tighter.

## Recipes, not defaults

The library stays style-agnostic: components read system tokens, and a recipe changes only token values. Load a recipe's file, or copy it into your project to edit it:

```bash
npx webui.dev add depth-theme
```

Glass is a material, not a theme. `--material-glass` with `--glass-blur`, `--glass-saturate` and `--glass-edge` draws translucent bars and floating chrome in every recipe, and turns opaque when people ask for reduced transparency or more contrast.

## Apply a theme

Load a theme file after the design system to apply it to the whole page:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/webui.dev@0/dist/css/index.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/webui.dev@0/dist/css/themes/depth.css">
```

To switch at runtime, load every theme you offer and set `data-theme` on `<html>`. Load `default.css` last, so a page without `data-theme` gets it:

```html
<link rel="stylesheet" href="…/css/themes/flat.css">
<link rel="stylesheet" href="…/css/themes/depth.css">
<link rel="stylesheet" href="…/css/themes/mono.css">
<link rel="stylesheet" href="…/css/themes/default.css">
```

```js
document.documentElement.dataset.theme = 'depth'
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
