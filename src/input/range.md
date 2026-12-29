---
title: Range
summary: A thin line and a knob that is easy to grab.
for: Set an amount by eye
is: <input type="range">
also: slider, price range, two knobs
platform: input type="range", output
touch: Drag the knob
cursor: Drag, or click on the line
keyboard: Arrows, Home, End
default: One knob
values: Two in `<fieldset class="range">`: from and to
yours: `min`, `max` and `step`
clash: Two inputs with different `min` or `max` on one line
---

```html demo
<div class="field" style="max-inline-size: 24rem">
  <div class="row"><label for="budget">Budget, €</label><output class="end" for="budget">120</output></div>
  <input id="budget" type="range" min="20" max="400" step="10" value="120">
</div>
```

It is `<input type="range">`. An `<output for="id">` shows the value as it moves.

## From and to

Two of them in `<fieldset class="range">` share one line. The knobs never pass each other, and a press on the line moves the nearer one.

```html demo
<form style="max-inline-size: 24rem">
  <fieldset class="range">
    <legend>Price for a night, €</legend>
    <label>From <input id="low" name="from" type="range" min="20" max="400" step="10" value="80"><output for="low">80</output></label>
    <label>To <input id="high" name="to" type="range" min="20" max="400" step="10" value="220"><output for="high">220</output></label>
  </fieldset>
</form>
```

They are two ordinary fields: a form sends both, a screen reader reads both with the name of the group, and a reset brings them back.
