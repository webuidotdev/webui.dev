---
title: Headless and styling
description: Elements ship behavior and no visual CSS. The design system is a separate layer you can adjust, override, replace or remove.
order: 1
---

Every element in webui.dev is **headless**: it brings state, keyboard support, ARIA, focus management and gestures, and no colors, borders, radii, shadows, fonts or spacing. What you see comes from the design system, a stylesheet in cascade layers that you can change at any level, lightest first.

## Customize, lightest first

1. **Tokens.** Change `--accent-hue` and `--accent-chroma`, and every accent color follows. Depth tokens set how surfaces sink and rise. See [Tokens](/design-system/tokens) and [Depth](/design-system/depth).
2. **Component tokens.** Each component reads its sizes and radii from variables with an empty override hook, such as `--button-radius-override`.
3. **States, parts and variables.** Style an element's own states and mechanics from your CSS.
4. **Your CSS wins.** Everything in the design system sits in `@layer ui.*`, so any unlayered rule of yours overrides it, whatever its specificity.
5. **Unstyled.** Don't load the skins, or the CSS at all; the elements work the same.
7. **Eject.** Copy a skin into your project with `npx webui.dev eject <tag>` and own it.

## Cascade layers

The design system declares its layers once, first thing in every file:

```css
@layer ui.reset, ui.tokens, ui.base, ui.layouts, ui.components, ui.skins, ui.utilities, ui.mechanics;
```

| Layer | Holds |
| --- | --- |
| `ui.reset` | Platform fixes with zero specificity |
| `ui.tokens` | Design tokens and themes |
| `ui.base` | The classless look of native elements |
| `ui.layouts` | `data-layout` primitives |
| `ui.components` | CSS-only components: buttons, cards, badges… |
| `ui.skins` | The default look of each element |
| `ui.utilities` | A few single-purpose classes |
| `ui.mechanics` | What elements need to work: positioning modes, scroll snap, touch action |

Later layers win over earlier ones, and CSS outside any layer wins over all of them. Inside the layers every selector is wrapped in `:where()`, so a single class of yours is enough. No `!important`, no specificity games.

::demo{title="Your CSS wins"}
```html
<button type="button" data-variant="solid">Default</button>
<button type="button" data-variant="solid" class="pill">Pill</button>
<button type="button" data-variant="solid" class="ink">Ink</button>
```
```css
/* Unlayered: beats every ui.* layer. */
.pill { --button-radius-override: var(--radius-full); }
.ink { background: var(--color-bg-inverse); color: var(--color-text-inverse); }
```
::

## Component tokens

Components read their measurements through variables with an override hook, following one pattern:

```css
--button-radius: var(--button-radius-override, var(--radius-lg));
```

Set the `-override` variable on any ancestor to change every button below it, or on one element to change it alone:

```css
:root { --button-radius-override: 999px; }
.toolbar { --button-height-override: var(--control-height-sm); }
```

The hooks cover buttons, fields, dialogs, popovers, cards, callouts, badges, avatars, spinners, progress rings, segmented controls, switches, the navbar and pagination. Each [component](/design-system/components) lists its own.

## Tones and variants

Components take their color family from `data-tone` and their emphasis from `data-variant`. Tones don't inherit, so a tone applies only to the element that carries it.

::demo{title="Tones"}
```html
<button type="button" data-variant="solid" data-tone="danger">Delete</button>
<button type="button" data-variant="soft" data-tone="success">Confirm</button>
<button type="button" data-variant="outline" data-tone="accent">Invite</button>
<span class="badge" data-tone="warning">Due soon</span>
<span class="badge" data-tone="info">Beta</span>
```
::

## Element states

Elements expose their state through the native custom state API, as `:state()` pseudo-classes. Nothing is mirrored into attributes, so framework re-renders and server swaps can't erase it.

```css
sheet-view:state(dragging) { cursor: grabbing; }
pop-over:state(open) { box-shadow: var(--shadow-3); }
body:has(sheet-view:state(open)) { overflow: clip; }
```

| Kind | States |
| --- | --- |
| Lifecycle | `open`, `starting`, `ending`, `instant` |
| Interaction | `dragging`, `snapped`, `covered`, `expanded`, `swiping`, `loading`, `inview` |
| Presentation | `sheet`, `inline` |
| Placement | `side-top`, `side-bottom`, `align-start`, `align-end`… |

The parts of your own markup carry ARIA states first (`aria-selected`, `aria-current`, `aria-expanded`, `aria-invalid`), then a few data attributes such as `data-highlighted` and `data-active`.

```css
[role="tab"][aria-selected="true"] { color: var(--color-accent-text); }
[role="option"][data-highlighted] { background: var(--color-bg-hover); }
```

## Parts

Your panels, buttons and lists are always your own light DOM elements. A few elements add mechanics nodes inside their shadow root, such as a backdrop or a track, and expose them as parts:

```css
pop-over::part(backdrop) { background: var(--color-bg-overlay); }
```

Where the platform has the node, there is no part: a sheet's scrim is its dialog's own `::backdrop`.

## Timelines and variables

Continuous values, like how far a sheet has been dragged, never go through a variable updated every frame: that would restyle every child on every frame. Elements expose them as **named scroll timelines** instead, and your keyframes run on the compositor:

```css
@keyframes dim {
  from { opacity: 0; }
  to { opacity: 1; }
}

main {
  animation: dim linear both;
  animation-timeline: --sheet;
}
```

Discrete values that change a few times at most, such as a detent's height or a toast's index in its stack, are published as CSS variables on the element:

```css
.toast {
  translate: 0 calc(var(--toast-index) * -8px);
}
```

Each element page lists its states, parts, timelines and variables, generated from its schema.

## Skins

The default look of each element lives in its own file, `webui.dev/css/skins/<tag>.css`, inside `@layer ui.skins`. A skin uses tokens only, covers every state (hover, press, focus, disabled, invalid, open, dragging, reduced motion, forced colors, dark mode, right-to-left) and styles the element before it's defined, with `:not(:defined)` rules that approximate the final layout.

Load skins with the design system, one at a time from `webui.dev/css/skins/<tag>.css`, or not at all.

## Unstyled mode

Elements never depend on their skin. Leave the CSS out and they keep their behavior, keyboard support and accessibility:

```js
import 'webui.dev/autoloader' // no CSS
```

Their mechanics (what makes a sheet a scroll-snap container, or what resets the default popover chrome) sit in each element's own shadow stylesheet, and any rule you write overrides them.
