# `<form-field>` — label, hint, error and validation timing

Wave 1 · pattern B. Plan §6.9.

## Anatomy
```html
<form-field>
  <label for="email">Email</label>
  <input id="email" name="email" type="email" required autocomplete="email">
  <small data-part="hint">We'll send a confirmation link.</small>
  <small data-part="error"></small>                 <!-- author provides it; the element fills the text (dev warning if missing, errors are then only announced) -->
  <small data-part="counter"></small>              <!-- optional, for maxlength -->
</form-field>
```
- The control is the first form-associated element: `input`, `select`, `textarea`, `select-picker > select`, `combo-box`, or any form-associated custom element.

## Behavior
- Wires ids (generating missing ones), `aria-describedby` = hint + error, and `aria-errormessage` = the error part's id while invalid. An id reference, not `ariaErrorMessageElements`: assigning the property writes `aria-errormessage=""`, which axe reports as a critical violation, and the parts share one tree scope, so the IDREF is equivalent (contract §7). The error stays in `aria-describedby` too, since `aria-errormessage` support is uneven.
- Validation timing:
  - errors show after interaction (`:user-invalid` semantics: on blur after an edit, or on submit);
  - they update live after the first reveal;
  - they clear when the field becomes valid.
- The error text comes from the control's `validationMessage`, localized overrides via attributes (`message-value-missing`, `message-type-mismatch`, `message-too-short`, `message-pattern-mismatch`, …), or a custom `validate` event handler (cancelable, `detail.setMessage(msg)`).
- Sets `aria-invalid` on the control only when the error is shown.
- Announces errors politely through the live region, once per reveal.
- Counter: for `maxlength`, shows "n of max" (localized via `Intl.PluralRules`/`NumberFormat`) and announces at thresholds.
- Required marker: sets `:state(required)` on the host so the skin can style the label.
- Form submit: on a failed submit, focuses the first invalid field (the form-level recipe). `form-field` only reports.

## API
- **Attributes:** the `message-*` overrides, `validate-on` (`blur` default | `input` | `submit`).
- **Events:** `validate` (cancelable, `detail: { control, validity, setMessage }`).
- **States:** `invalid`, `valid`, `touched`, `required`, `disabled`.

## Skin
Label / hint / error layout, invalid color + icon (not color alone), counter alignment, spacing per `better-layout`, 16 px inputs on coarse pointers.

## Tests
- `aria-describedby` wiring.
- The error appears only after interaction; message overrides.
- `aria-invalid` toggles.
- The live announcement happens once.
- The counter.
- Works with `select-picker` and a textarea.
- axe passes.

## Docs demos
Email with hint, password with rules, textarea with counter, select, custom validation (username taken), full form with error summary (pattern).

## Patterns
`validated-form` (upgrade the seeded CSS-only item to use `form-field`).
