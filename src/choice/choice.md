---
group: Type
title: Choice
summary: Checkboxes, radios, switches, segments and chips. All of them are real inputs in a form.
platform: native inputs, :has(), anchor positioning
---

```html demo
<form class="stack" style="gap: 1.25rem">
  <fieldset class="segmented">
    <legend class="visually-hidden">Trip</legend>
    <label><input type="radio" name="trip" value="one" checked>One way</label>
    <label><input type="radio" name="trip" value="return">Return</label>
    <label><input type="radio" name="trip" value="pass">Day pass</label>
  </fieldset>
  <div class="row">
    <label class="chip"><input type="checkbox" checked>Bicycle</label>
    <label class="chip"><input type="checkbox">Dog</label>
    <label class="chip"><input type="checkbox">Stroller</label>
  </div>
  <label><input type="checkbox" role="switch" checked> Remind me an hour before</label>
  <label><input type="checkbox"> Send me news</label>
</form>
```

| Markup                                     | For                           |
| ------------------------------------------ | ----------------------------- |
| `<label><input type="checkbox">`           | Yes or no, sent with the form |
| `role="switch"` on it                      | On or off, at once            |
| `<fieldset class="segmented">` with radios | One of two to five            |
| `<label class="chip">`                     | Any of many                   |

The whole label is the target, 44 px high on a touch screen.
