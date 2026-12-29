---
title: Reel
summary: A row of things you swipe through. It has the momentum and the snapping of the system, because the browser scrolls it.
for: Look through many things in one row
is: class="reel"
also: carousel, slider, gallery
platform: scroll snap, scroll markers
touch: Swipe
cursor: Scroll with two fingers, or Shift and the wheel
keyboard: Arrows
knobs: --min 8 24 1 rem 14
---

```html demo
<div class="stack">
  <div class="reel dots" id="towns" style="--min: 14rem" tabindex="0" role="region" aria-roledescription="carousel" aria-label="Towns">
    <div class="card" role="group" aria-roledescription="slide" aria-label="1 of 4">Onomichi<br><span class="muted">Temple walk, cats</span></div>
    <div class="card" role="group" aria-roledescription="slide" aria-label="2 of 4">Takamatsu<br><span class="muted">Udon, a garden</span></div>
    <div class="card" role="group" aria-roledescription="slide" aria-label="3 of 4">Matsuyama<br><span class="muted">Old baths</span></div>
    <div class="card" role="group" aria-roledescription="slide" aria-label="4 of 4">Kochi<br><span class="muted">Sunday market</span></div>
  </div>
  <div class="row">
    <button class="icon" command="--previous" commandfor="towns" aria-label="Previous">←</button>
    <button class="icon" command="--next" commandfor="towns" aria-label="Next">→</button>
  </div>
</div>
```

| | |
| --- | --- |
| `class="reel"` | A row that scrolls sideways and stops at an item |
| `--min` | How wide an item is. It leaves room for a glimpse of the next one |
| `class="reel dots"` | Dots under it. The browser makes them, for now in Chrome and Edge |
| `--previous` `--next` | [Commands](/press/command) for buttons |

To let a mouse throw it too, add [`drag()`](/build/gesture). A reel with nothing to focus inside needs `tabindex="0"` and a name. `aria-roledescription` and the number of each item are what a screen reader says, so write them in the language of the page.
