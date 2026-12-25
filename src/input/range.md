---
title: Range
summary: A thin line and a knob that is easy to grab.
for: Set an amount by eye
is: <input type="range">
also: slider
platform: input type="range", output
touch: Drag the knob
cursor: Drag, or click on the line
keyboard: Arrows, Home, End
---

```html demo
<div class="field" style="max-inline-size: 24rem">
  <div class="row"><label for="budget">Budget, €</label><output class="end" for="budget">120</output></div>
  <input id="budget" type="range" min="20" max="400" step="10" value="120">
</div>
```

It is `<input type="range">`. An `<output for="id">` shows the value as it moves.
