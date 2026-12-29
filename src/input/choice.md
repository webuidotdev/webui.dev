---
title: Choice
summary: Checkboxes, radios, switches, segments and chips. All of them are real inputs in a form.
for: Pick one, or switch something on
is: <input role="switch">
also: checkbox, select all, radio, switch, toggle, segmented control, chips
platform: native inputs, :has(), anchor positioning
touch: Tap, or slide across the segments
cursor: Click
keyboard: Space, arrows between radios
clash: `all` on anything but a checkbox
---

```html demo
<form class="stack" style="gap: 1.25rem; max-inline-size: 24rem">
  <fieldset class="segmented" selectable>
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
| `all="mail"` on a checkbox                 | All with the name `mail`      |

With [`selectable`](/hold/select) the choice follows a finger that slides along the track. The whole label is the target, 44 px high on a touch screen.

## One for all

```html demo
<form style="max-inline-size: 24rem">
  <ul class="card">
    <li><label class="grow"><input type="checkbox" all="mail"> <strong>All letters</strong></label></li>
    <li><label class="grow"><input type="checkbox" name="mail" value="1"> Bill for December</label></li>
    <li><label class="grow"><input type="checkbox" name="mail" value="2" checked> Ferry tickets</label></li>
    <li><label class="grow"><input type="checkbox" name="mail" value="3"> Photos from Naoshima</label></li>
  </ul>
</form>
```

It turns all of them on or off, and shows a dash when only some are. Rows that come later count too. The form sends the ones that are on, as always. The box itself needs no `name`.
