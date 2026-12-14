---
title: Navigation stack
description: A full-height app screen whose trips grow out of their tiles and whose rows slide in, with a large title that collapses into the bar and an edge swipe back.
---

An app screen you drill into: tap a trip and it grows out of its tile, tap a row and the next screen slides in from the side, then drag from the start edge (the left edge, or the right edge in right-to-left pages) or tap the back button to return. The large title scrolls away under a glass bar as you read.

::demo{pattern="navigation-stack" device="phone" padding="0" align="start"}
::

## Built from

- [`<view-stack>`](/elements/view-stack): every screen is a `<section data-view>`. Buttons with `command="--push"` open a screen, `command="--back"` goes back. `data-transition="zoom"` on the trip tiles grows the trip out of its tile and shrinks it back.
- The view-stack skin: the bar with its back button and title, the large title that collapses into it, the slide and zoom transitions and the swipe's dim and shadow.
- Tones: each trip takes its colors from a tone class, in every theme and color scheme.
- No script. The commands do the navigation.

## The code

The HTML and CSS are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add navigation-stack
```

The pattern fills the screen (`block-size: 100dvh`) and pads its bars for the notch and the home indicator. To put it in a smaller box, set the stack's height instead:

```css
.navigation-stack { block-size: 32rem; }
```

## Variants

- **History entries.** Add `history` to the stack, so the browser's back button and back gesture go back through the screens and a reload keeps the one on screen. `history="hash"` also puts the screen in the URL (`#lisbon`), so it can be linked. The edge swipe turns off, since the browser's gesture already goes back.
- **Slide only.** Drop `data-transition="zoom"` from the tiles for a list of items that aren't visual, like settings.
- **Open on a screen.** Set `view="packing"` on the stack. Back still returns to Trips, because the element reads the path from the push buttons.
- **More columns.** The tile grid fills the width with columns of at least 9.5rem, so tablets get three or four.

## Accessibility

- Each screen is a region named by its heading. The bar's small title is `aria-hidden="true"` wherever a large title already names the screen.
- Opening a screen moves focus to its heading, and going back returns focus to the tile or row you came from.
- Every screen but the first has a back button that names where it goes, so the swipe is never the only way back (WCAG 2.5.7).
- Rows are full-width buttons at least 48px tall; tiles are larger still. Focus rings sit inside the rounded groups, which clip anything outside.
- Checkboxes in the packing list are native, with their labels as the row.
- Under forced colors, the tiles, groups and heroes keep their edges, and the chevrons and icon tiles paint in text colors.

## Motion

- Pushes and pops run on the default spring (perceptual 0.4 s, no bounce, `--spring-default`): the new screen slides in from the inline end with a shadow, while the one behind moves 30% the other way and dims to 92% brightness. Pops play the same path backwards.
- A zoom grows the screen out of the tile on the same spring, its corners opening from the tile's radius to square, while the grid behind recedes to 94%. The content crossfades in the first 250 ms (`--duration-modal`, `--ease-out`), while the box keeps moving; the tile's own snapshot fades out in half that, so its enlarged text never lingers over the trip.
- The edge swipe follows the finger 1:1 after a 10px direction lock. Past half the width, or with a flick faster than 0.11 px/ms, it goes back; otherwise it springs home from the finger's speed.
- Keyboard navigation and reduced motion switch screens instantly. Taps during a transition reach the screen underneath while the transition plays on.

## Platform

::tiers{pattern="navigation-stack"}
::

Transitions play as document view transitions in current browsers, because the screens scroll on their own; older browsers switch screens instantly. Without invoker commands (Safari before 26.2, Firefox before 144), load `webui.dev/polyfills`.

## Learned from

The stack follows the navigation controllers of phone operating systems: push from the trailing edge with the previous screen parallaxed behind it, an interactive swipe back from the leading edge, large titles that collapse into the bar, and the zoom transition that grows a detail screen out of the cell it came from. The swipe's thresholds and springs follow Apple's talks on fluid interfaces, and the history handling the web platform's stack drill-down guidance.
