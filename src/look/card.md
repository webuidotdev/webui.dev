---
title: Card
summary: A surface raised from the page. On a link it lifts under the cursor and goes down when pressed.
for: Set one thing apart
is: class="card"
platform: :is(), hover media query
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

An image or a video as the first child goes edge to edge.
