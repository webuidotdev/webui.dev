---
title: Range slider
description: Native range inputs stacked on one track for a value or a range, with thumbs that never cross, presses anywhere on the track, vertical and right-to-left.
tag: range-slider
category: Forms
wave: W1
status: experimental
apg: https://www.w3.org/WAI/ARIA/apg/patterns/slider-multithumb/
---

`<range-slider>` puts one or more native `<input type="range">` on one track. The inputs keep everything a native slider does: arrow, Page and Home/End keys, the screen reader's slider role and value, and form submission under their own names. The element gives them shared bounds, keeps `gap` between thumbs so they never cross, moves the nearest thumb to wherever you press on the track and drags it, runs bottom to top with `orientation="vertical"`, mirrors in right-to-left, and publishes the filled part as `--range-start` and `--range-end` for the skin.

::demo{title="Price range" height="220"}
```html
<fieldset data-layout="stack" style="min-inline-size: 18rem">
  <legend>Price</legend>
  <range-slider min="0" max="500" step="10" gap="20">
    <input type="range" name="price-min" value="100" aria-label="Minimum price">
    <input type="range" name="price-max" value="400" aria-label="Maximum price">
  </range-slider>
</fieldset>
```
::

## Anatomy

::anatomy{tag="range-slider"}
```html
<range-slider min="0" max="500" step="10" gap="20">                        <!-- shared bounds -->
  <input type="range" name="price-min" value="100" aria-label="Minimum price">  <!-- one per thumb -->
  <input type="range" name="price-max" value="400" aria-label="Maximum price">
</range-slider>
```
::

- **Label each thumb.** Two unnamed thumbs get "Minimum" and "Maximum" in the page's language; say what they bound instead.
- **Bounds live on the element.** It writes `min`, `max` and `step` to every input, and re-reads each input's `value` once the bounds are there (the parser clamps it to 0–100 before that).
- **One input** is a single-value slider with a filled track from the start.

## API

::api{tag="range-slider"}
::

## Styling

| State or property | What |
| --- | --- |
| `:state(vertical)` | `orientation="vertical"`: the inputs run bottom to top |
| `:state(dragging)` | a pointer drag is moving a thumb |
| `--range-start`, `--range-end` | the filled part, as percentages of the track |

The default skin draws the track and its fill on the element (`--range-slider-track-override`), keeps only the inputs' thumbs (`--range-slider-thumb-override`), rings the focused thumb and grows it a little while dragged. In forced colors the track becomes a border and the thumbs take `Highlight`.
