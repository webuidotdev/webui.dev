---
title: Hold to select
summary: Hold a row, then slide over the others. The way you pick photos, for any list with checkboxes.
for: Pick many at once
is: selectable
also: multiselect, checkbox
platform: pointer events, native checkboxes
touch: Hold a row, slide over others
cursor: Drag across the boxes, or Shift click
keyboard: Arrows, Home, End, with Shift to select, Ctrl+A
default: Around checkboxes a hold starts it. Around radios the choice follows the finger at once
clash: A row [menu](/hold/menu): the hold selects, and the menu opens from its button
---

```html demo
<ul class="card" selectable style="max-inline-size: 24rem">
  <li><label><input type="checkbox" name="photo" value="1"> Harbor at dusk</label></li>
  <li><label><input type="checkbox" name="photo" value="2"> Yellow pumpkin</label></li>
  <li><label><input type="checkbox" name="photo" value="3"> Ferry deck</label></li>
  <li><label><input type="checkbox" name="photo" value="4"> Old bathhouse</label></li>
  <li><label><input type="checkbox" name="photo" value="5"> Last boat</label></li>
</ul>
```

From the keyboard the arrows, Home and End go from box to box, Shift takes the ones on the way, and Ctrl+A or ⌘A selects all, then none.

Slide back, and what you passed too far becomes as it was. Each box sends its own `input` and `change`, and a form sends them as usual.

## One of a few

Around radios nothing has to be held: the choice follows the finger.

```html demo
<fieldset class="segmented" selectable>
  <legend class="visually-hidden">Trip</legend>
  <label><input type="radio" name="trip" value="day" checked>Day</label>
  <label><input type="radio" name="trip" value="week">Week</label>
  <label><input type="radio" name="trip" value="month">Month</label>
</fieldset>
```
