# range-slider

One or more native range inputs on one track: a single value, or a range whose thumbs never cross. The inputs keep the keyboard, assistive technology and form submission; the element gives them shared bounds (`min`, `max`, `step`), keeps `gap` between thumbs, takes presses and drags anywhere on the track for the nearest thumb, runs bottom to top with `orientation="vertical"`, mirrors in right-to-left, and publishes the filled part as `--range-start` and `--range-end`.

```html
<range-slider min="0" max="500" step="10" gap="20">
  <input type="range" name="price-min" value="100" aria-label="Minimum price">
  <input type="range" name="price-max" value="400" aria-label="Maximum price">
</range-slider>
```

- Each input submits under its own `name`. Name each one for people too; two unnamed thumbs get "Minimum" and "Maximum" in the page's language.
- `input` and `change` fire from the inputs for keyboard and pointer changes alike.
- `:state(vertical)`, `:state(dragging)`; `--range-start`, `--range-end` as percentages of the track.

Pattern: [APG multi-thumb slider](https://www.w3.org/WAI/ARIA/apg/patterns/slider-multithumb/), built on native `<input type="range">`.
