---
title: Forms
description: Native controls, native validation and messages that appear at the right moment. Elements that hold a value take part in forms like inputs do.
order: 3.5
---

Forms are where native HTML already does the most: labels, validation, autofill, the right keyboard on phones, and submission without any script. webui.dev styles all of it and adds only what's missing.

## Fields

A field is a label, its control, an optional hint and an error message. The `.field` component lays them out and shows the error only once the control is invalid **after interaction**, through `:user-invalid`. Nobody sees a red field before they've typed in it.

::demo{title="Validation after interaction" height="360" align="start"}
```html
<form class="signup" data-layout="stack">
  <div class="field">
    <label for="email">Email</label>
    <input id="email" name="email" type="email" required autocomplete="email" aria-describedby="email-hint">
    <small data-part="hint" id="email-hint">We'll send a confirmation link.</small>
    <small data-part="error">Enter an email address like name@example.com.</small>
  </div>
  <div class="field">
    <label for="bio">Bio</label>
    <textarea id="bio" name="bio" maxlength="160" aria-describedby="bio-counter"></textarea>
    <small data-part="counter" id="bio-counter" aria-live="polite">0 of 160</small>
  </div>
  <button data-variant="solid">Create account</button>
  <p class="signup-status" role="status"></p>
</form>
```
```css
.signup { --gap: var(--space-5); max-inline-size: 22rem; }
.signup > button { justify-self: start; }
.signup-status:empty { display: none; }
```
```js
const form = document.querySelector('.signup')
const bio = form.elements.bio
const counter = document.getElementById('bio-counter')
bio.addEventListener('input', () => (counter.textContent = `${bio.value.length} of 160`))
form.addEventListener('submit', (event) => {
  event.preventDefault()
  form.querySelector('.signup-status').textContent = 'Account created.'
})
```
::

Leave the field and it turns red with its message; fix it and the message goes away. The browser blocks submission while a constraint fails and moves focus to the first invalid control, with no script involved.

### Messages that help

- **State the fix, not the fault.** "Enter an email address like name@example.com" beats "Invalid email".
- Link the hint to its control with `aria-describedby`, so screen readers read it with the label.
- Use `autocomplete` tokens (`email`, `new-password`, `street-address`) so browsers and password managers fill forms correctly, with the matching `type` and `inputmode`.
- Keep the submit button enabled. While a request is pending, set `aria-busy="true"` on it: the design system shows a spinner next to its label.

## Choices

Checkboxes, radios and switches are drawn with CSS, on the native inputs, so they keep their keyboard behavior, their form value and their semantics. A switch is a checkbox with `role="switch"`, or the native `switch` attribute where Safari supports it.

::demo{title="Choices" align="start"}
```html
<div data-layout="switcher" style="--threshold: 30rem">
  <fieldset>
    <legend>Notifications</legend>
    <div data-layout="stack" style="--gap: var(--space-2)">
      <label><input type="checkbox" checked> Replies</label>
      <label><input type="checkbox"> Weekly summary</label>
      <label><input type="checkbox" disabled> Product news</label>
    </div>
  </fieldset>
  <fieldset>
    <legend>Plan</legend>
    <div data-layout="stack" style="--gap: var(--space-2)">
      <label><input type="radio" name="plan" value="free"> Free</label>
      <label><input type="radio" name="plan" value="pro" checked> Pro</label>
      <label class="switch-row">Yearly billing <input type="checkbox" role="switch" checked></label>
    </div>
  </fieldset>
</div>
```
::

A single choice among a few options reads best as a [segmented control](/patterns/segmented-control): native radios, with a surface that slides between them.

## Selects and text areas

- On fine pointers, where the browser supports `appearance: base-select`, a `<select>` opens a styled picker that can show icons and descriptions. On touch screens it keeps the native picker, which is faster to use with a thumb.
- `<textarea>` grows with its content through `field-sizing: content`, from three lines up.

::demo{title="Select and text area" height="300" align="start"}
```html
<div data-layout="stack" style="max-inline-size: 22rem">
  <label>Country
    <select name="country" autocomplete="country">
      <option>Canada</option>
      <option selected>Denmark</option>
      <option>Japan</option>
      <option>Portugal</option>
    </select>
  </label>
  <label>Message <textarea placeholder="It grows as you type"></textarea></label>
</div>
```
::

## Elements in forms

Elements follow the same rules as native controls:

- Elements that **hold a value**, such as a combobox or a sortable list, are form-associated. They submit their value with the form, report validity like inputs (`required`, `setCustomValidity()`, `:user-invalid`), reset with the form and restore their state when you come back to the page.
- Elements that **wrap** a native control, such as the select picker or the form field, leave that control as the only form participant. The form sees one value and one `change` event.

## Error summaries

For long forms, list the problems at the top after a failed submit, each linking to its field. The [validated form](/patterns/validated-form) pattern does this with a few lines of script on top of the native constraints.

::pattern-card{name="validated-form"}
::
