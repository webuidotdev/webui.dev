---
title: Scroll
summary: An area whose edges fade while there is more, and things that come in as they enter the screen. No script.
for: Fit something long in a small place
is: class="scroll"
platform: scroll-driven animations, mask-image
---

```html demo
<div class="card sunken" style="max-inline-size: 24rem">
  <div class="scroll stack" style="block-size: 14rem" tabindex="0" role="region" aria-label="Timetable">
    <div class="card reveal">9:22 to Miyanoura</div>
    <div class="card reveal">10:30 to Miyanoura</div>
    <div class="card reveal">11:00 to Honmura</div>
    <div class="card reveal">12:20 to Miyanoura</div>
    <div class="card reveal">13:30 to Honmura</div>
    <div class="card reveal">14:25 to Miyanoura</div>
  </div>
</div>
```

| Class    | What it does                                                      |
| -------- | ----------------------------------------------------------------- |
| `scroll` | A thin scrollbar and fading edges. `--fade` is how far they reach |
| `reveal` | Fades and rises while entering the screen                         |

The browser ties both to the scroll position, so they never fall behind the finger. A scroll area with nothing to focus inside needs `tabindex="0"` and a name.
