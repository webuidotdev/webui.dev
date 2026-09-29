---
title: Tokens
description: Every design decision as a CSS custom property, drawn with its live value. Switch the theme or the color scheme and everything here follows.
order: 2
---

Tokens are plain, unprefixed CSS custom properties, defined on `:root` inside `@layer ui.tokens`. Their source is JSON in the [Design Tokens format](https://www.designtokens.org/) (DTCG 2025.10), which also builds a JSON export for design tools.

They come in three tiers:

- **Reference**: the raw ramps and scales. Nothing in a skin uses them directly.
- **System**: what components use, named for their role, such as `--color-text-secondary` or `--radius-lg`.
- **Component**: sizes for one component, each with an override hook, such as `--button-radius-override`.

Use system tokens in your own CSS too. They're the ones themes change and the contrast check covers.

## Color ramps

Each hue has 12 steps, and each step has a job. Steps 1 and 2 are backgrounds, 3 to 5 fill components at rest, on hover and when pressed, 6 to 8 draw borders (8 is the focus ring), 9 and 10 are solid fills, and 11 and 12 are text. Every hue shares one lightness per step, so step 9 is equally strong in every color.

::tokens{kind="ramps"}
::

The ramps use OKLCH and `light-dark()`, so one declaration covers both schemes. The gray and accent ramps are computed from four numbers, `--gray-hue`, `--gray-chroma`, `--accent-hue` and `--accent-chroma`, which is all a brand theme changes.

## Backgrounds

::tokens{kind="colors" prefix="--color-bg-"}
::

## Text

::tokens{kind="colors" prefix="--color-text-"}
::

## Borders

::tokens{kind="colors" prefix="--color-border-"}
::

## Accent and status

One accent, and a status color only where the product shows that status. Each has the same five roles, named `--color-<family>-<role>`: a subtle background, a border, a solid fill, its hover, and text. Text on a solid fill has its own token, such as `--color-text-on-danger`.

::tokens{kind="roles"}
::

## Type

The system font stack puts each platform's own font first, so text looks native everywhere and CJK text follows `lang` on Windows. Sizes are in `rem`, so they follow the reader's settings.

::tokens{kind="type"}
::

::tokens{kind="list" prefix="--font-"}
::

::tokens{kind="list" prefix="--weight-"}
::

## Space

A 4px unit, with gaps between groups at least twice the gaps within them.

::tokens{kind="space"}
::

`--density` multiplies control padding; set it with `data-density="compact"` or `"comfortable"`. Controls are 32, 40 or 48px tall, and every target reaches at least 24px, or 44px on touch screens.

::tokens{kind="list" prefix="--control-height-"}
::

## Radii

Nested corners stay concentric: the outer radius equals the inner radius plus the padding between them. `--radius-conditional` goes square when a card or sheet spans the full width of a phone.

::tokens{kind="radius"}
::

## Depth

Surfaces get their edge from a shadow used as a border, darker in light mode and lighter in dark mode. Overlays rise through five elevations, all derived from `--shadow-color` and `--shadow-strength`.

::tokens{kind="shadow"}
::

Materials are the translucent fills of bars, popovers and sheets. They turn opaque under reduced transparency and increased contrast.

::tokens{kind="list" prefix="--material-"}
::

## Focus

::tokens{kind="list" prefix="--focus-ring-"}
::

## Motion

Curves, durations and springs. The [motion guide](/guides/motion-and-transitions) explains when each is used.

::tokens{kind="easing"}
::

::tokens{kind="duration"}
::

## Layout

Breakpoints are documented constants: custom properties can't be used inside `@media`, so the design system writes their values directly. Containers set comfortable widths for content.

::tokens{kind="list" prefix="--container-"}
::

There is no z-index scale. Dialogs, popovers and toasts live in the top layer, above everything; the only z-index token is `--z-sticky`, for sticky bars.

## Make a brand theme

Set the hue and chroma of the accent, and optionally the grays, on `:root` or any element:

```css
:root {
  --accent-hue: 150;
  --accent-chroma: 0.14;
}
```

Every accent step, the focus ring and the text on accent fills follow. Light accents, such as yellows and bright greens, may need dark text on their fills: set `--color-text-on-accent` for browsers without `contrast-color()`.

Before you ship, measure every pair in both schemes. The repository's contrast check does it from the built CSS:

```sh
node packages/tokens/scripts/contrast.mjs --accent-hue=150 --accent-chroma=0.14
```

It reports failing pairs, colors that fall outside sRGB, the highest chroma that stays in gamut for your hue, and accents that come too close to a status color.
