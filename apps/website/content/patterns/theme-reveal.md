---
title: Theme reveal
description: A light and dark switch whose new colors spread out in a circle from the button.
---

Press the moon and the dark colors spread out from the button in a circle until they fill the page; press the sun to go back. The page follows the device until you switch, and remembers the switch for the next visit.

::demo{pattern="theme-reveal" height="320"}
::

## Built from

- The design system's one color mechanism: `<meta name="color-scheme">` with `light-dark()` tokens. The switch writes `light` or `dark` into the meta tag, or `light dark` to follow the device again.
- `document.startViewTransition()` with the type `theme-reveal`, and a `clip-path: circle()` animation on `::view-transition-new(root)` from the button's center to the farthest corner.
- `data-transitions="none"` on `<html>` while the colors change, the design system's switch for suspending transitions.
- localStorage under `color-scheme`, the key the starters' head script reads before the first paint.

## The code

The HTML, CSS and JavaScript are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add theme-reveal
```

Load the script after the markup:

```html
<script type="module" src="/ui/theme-reveal/theme-reveal.js"></script>
```

To apply a stored choice before the first paint, keep the starters' classic head script (a strict CSP allows it by its hash). Without it the script applies the choice when it runs, a moment after the page appears.

## Variants

- **A text switch.** Replace the icons with text, as the starters do ("Dark theme"); keep `aria-pressed`.
- **From anywhere.** The circle starts at the element passed to `reveal()`: a menu item, a settings row.
- **Themes, not only schemes.** The same reveal works for `data-theme` (default, flat, depth, mono): change the attribute inside the update instead of the meta tag.

## Accessibility

- The button is a toggle: its name says the scheme it pins ("Dark theme" on a light device) and `aria-pressed` says whether it is pinned. The icon shows the scheme it switches to.
- Without the script the button stays hidden, and the page follows the device.
- Every color comes from the tokens, so contrast holds in both schemes; the switch doesn't move focus.

## Motion

- The circle grows from the button's center to the farthest corner in 500 ms (`--duration-sheet`) on `--ease-in-out`: it travels across the whole screen, like a sheet. The old page stays still underneath.
- Transitions are suspended while the colors change, so hover colors don't fade on their own inside the snapshot (DESIGN.md: the theme switch suppresses transitions, and the reveal is opt-in).
- A switch from the keyboard, and every switch under reduced motion, is instant.

## Platform

::tiers{pattern="theme-reveal"}
::

Without view transitions the colors switch at once. Where transition types are missing, `data-theme-reveal` on `<html>` stands in for the type during the reveal.

## Learned from

The circular reveal is a classic of view transition demos, and Android's circular reveal animation showed why it should start at the control you touched.
