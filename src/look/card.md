---
title: Card
summary: A surface raised from the page. On a link it lifts under the cursor and goes down when pressed.
for: Set one thing apart
is: class="card"
platform: :is(), hover media query
default: The surface, corners, padding and shadow of the [theme](/look/theme). On a list a line between the rows, and nothing else
values: `sunken` or `soft`
yours: `--space`, `--radius` and `--depth`, or a `.card` of your own, which always wins
clash: `sunken` with `soft`
knobs: --space 0.5 2 0.05 rem 1; --depth 0 2 0.1 "" 1; --radius 0 1.5 0.05 rem 0.75
---

```html demo
<a class="card stack" href="#" style="gap: 0.375rem; max-inline-size: 20rem">
  <span class="badge">Exhibition</span>
  <strong>Light and paper</strong>
  <span class="muted">Lanterns by Akari Studio, until 14 March</span>
</a>
```

| Class         | Look                                                  |
| ------------- | ----------------------------------------------------- |
| `card`        | Raised                                                |
| `card sunken` | Pressed into the page, for what is less important     |
| `card soft`   | Filled with the tone: `card soft warning` is a notice |

An image or a video as the first child goes edge to edge. On a `<ul>` or an `<ol>` it is a [list](/look/list) with a line between the rows.

## With your look, or without ours

The class is a look and nothing more. Leave it out, and [`sortable`](/drag/sort), [`selectable`](/hold/select) and [swipe actions](/swipe/actions) work the same.

The library lies in `@layer ui`, so your own rule wins without `!important`:

```css
.card {
  border-radius: 0;
  box-shadow: none;
}
```
