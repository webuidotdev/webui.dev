---
title: Depth
description: The page is a plane lit from above. Every surface sinks into it, rises from it or floats over it.
order: 3
---

There is one look, and it is built on depth. Light falls from above, so a surface that rises catches it along its top edge and a surface that sinks is shaded there. Three layers around the page plane are enough to show what you can press, what you can type into and what sits on top.

::demo{title="The four layers" height="360"}
```html
<div data-layout="grid" style="--min: 11rem">
  <div data-depth="concave" style="padding: 1rem; border-radius: var(--radius-xl)">
    <strong>Concave</strong>
    <p>Sunk into the page. Fields, tracks, code, pressed buttons.</p>
  </div>
  <div style="padding: 1rem">
    <strong>Plane</strong>
    <p>The page itself. Text, sections, lists.</p>
  </div>
  <div data-depth="convex" style="padding: 1rem; border-radius: var(--radius-xl)">
    <strong>Convex</strong>
    <p>Rises from it. Buttons, cards, chips, thumbs.</p>
  </div>
  <div data-depth="floating" style="padding: 1rem; border-radius: var(--radius-xl)">
    <strong>Floating</strong>
    <p>Detached above it. Menus, popovers, sheets, dialogs.</p>
  </div>
</div>
```
::

## The layers

| Layer | Fill | Edge | Light |
| --- | --- | --- | --- |
| Concave | `--color-bg-sunken`, darker than its surroundings | `--depth-concave`: an inner shadow along the top, a light catch along the bottom lip | `--depth-concave-sheen`, darker at the top |
| Plane | `--color-bg-page`, `--color-bg-surface` | none | none |
| Convex | `--color-bg-raised`, lighter than its surroundings | `--depth-convex`: a bright top edge, a darker bottom edge | `--depth-convex-sheen`, lighter at the top, and `--depth-convex-specular`, a glint |
| Floating | `--material-overlay` | `--material-edge` and a cast shadow, `--shadow-3` to `--shadow-5` | `--depth-convex-sheen` |

Native elements and every component already sit on the right layer: a button is convex and turns concave while pressed, a field is concave, a menu floats. Put anything else on a layer with `data-depth`:

```html
<section data-depth="concave">…</section>
<aside data-depth="convex">…</aside>
<div data-depth="floating">…</div>
```

Cards take the same layers: convex by default, `data-variant="floating"` or `data-variant="concave"`.

## Rules

- **Light from above, always.** Higher reads lighter, in light and dark.
- **Edges stay sharp.** Insets blur 2px at most, and they are white or black at low alpha over the fill, so an accent button keeps its own hue.
- **Every edge survives forced colors.** Shadows and gradients disappear there, so controls keep a real 1px border.
- **Depth shows hierarchy.** Lift a surface only when it sits above or acts differently from its neighbors.
- **Move, don't reshade.** Animate `opacity` and `transform`; change shadows only between states, such as a press.

## Your brand

Two numbers recolor everything: the accent's hue and chroma in OKLCH. The neutrals take a hue and chroma too.

```css
:root {
  --accent-hue: 150;
  --accent-chroma: 0.16;
  --gray-hue: 150;
  --gray-chroma: 0.01;
}
```

Every ramp, fill and focus ring is computed from them. [Tokens](/design-system/tokens#make-a-brand-theme) shows the contrast check that keeps text readable. Set them on any element to brand a region; `data-theme="default"` inside it restores the base values.

## Light and dark

One mechanism covers both schemes: `color-scheme` and `light-dark()`. Native controls, scrollbars and the canvas switch with the tokens.

- The page follows the system: `<meta name="color-scheme" content="light dark">`.
- Pin a scheme for the page by changing the meta tag to `light` or `dark`. The [boilerplate](/boilerplate) does it before the first paint, from a stored choice.
- Pin a scheme for a region with `data-color-scheme`:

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

A scheme toggle has two states: follow the system, or pin the opposite. Choosing the scheme the system already has goes back to following it.

Switching recolors everything at once, and running transitions would smear it. Set `data-transitions="none"` on `<html>` for two frames:

```js
function setScheme(scheme) {
  const root = document.documentElement
  root.dataset.transitions = 'none'
  document.querySelector('meta[name="color-scheme"]').content = scheme
  requestAnimationFrame(() => requestAnimationFrame(() => delete root.dataset.transitions))
}
```

## Preferences

| Preference | What changes |
| --- | --- |
| `prefers-contrast: more` | Text, borders and fills move at least 15 lightness points from their backgrounds; materials turn opaque |
| `forced-colors: active` | Tokens map to system colors; fills use `ButtonFace` with `ButtonText`, selection and focus use `Highlight` |
| `prefers-reduced-transparency: reduce` | Materials turn opaque and backdrop blur goes to zero |
| `prefers-reduced-motion: reduce` | Entrance scales become 1, stagger stops, the release spring loses its bounce |
