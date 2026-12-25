---
group: Type
title: Field
summary: A label, a control, help and an error. The error is the browser's own message, in the user's language.
platform: base-select, field-sizing, :user-invalid, typed attr()
---

```html demo
<form class="stack" style="gap: 1rem; max-inline-size: 24rem">
  <div class="field">
    <label for="mail">Email</label>
    <small id="mail-help">The ticket goes there</small>
    <input id="mail" type="email" required autocomplete="email"
      aria-describedby="mail-help" aria-errormessage="mail-error">
    <small id="mail-error" part="error"></small>
  </div>
  <label class="field">Class
    <select>
      <option>Deck</option>
      <option>Cabin</option>
      <option>Cabin with a window</option>
    </select>
  </label>
  <label class="field">Note for the crew
    <textarea placeholder="We bring two bicycles"></textarea>
  </label>
  <button class="solid">Continue</button>
</form>
```

| Markup                                   | What it does                                                            |
| ---------------------------------------- | ----------------------------------------------------------------------- |
| `<label class="field">Name <input>`      | The short form                                                          |
| `<div class="field">` with `<label for>` | The form with help and an error                                         |
| `aria-errormessage="id"`                 | That element shows the error after the user leaves the field or submits |
| `part="error"`                           | Its look. Text you write there stays instead of the browser's           |

`<textarea>` grows with its text. `<select>` has our list where the browser allows it, and the system one elsewhere.

## Code, files and numbers

```html demo
<div class="stack" style="gap: 1.25rem; max-inline-size: 24rem">
  <label class="field">Code from the message
    <input class="code" maxlength="6" inputmode="numeric" autocomplete="one-time-code">
  </label>
  <label class="drop">Drop a passport photo here, or press to choose
    <input type="file" accept="image/*">
  </label>
</div>
```

`class="code"` is one real field that looks like cells, so paste and autofill from a message just work. `class="drop"` is a file input as large as its label.
