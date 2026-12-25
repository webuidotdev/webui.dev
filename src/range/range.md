---
group: Type
title: Range
summary: A slider with a wide track, easy to grab with a thumb.
platform: input type="range", output
---

```html demo
<div class="field" style="max-inline-size: 24rem">
  <div class="row"><label for="budget">Budget, €</label><output class="end" for="budget">120</output></div>
  <input id="budget" type="range" min="20" max="400" step="10" value="120">
</div>
```

It is `<input type="range">`. An `<output for="id">` shows the value as it moves.
