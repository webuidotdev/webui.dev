---
title: Field
summary: A label, a control, help and an error. The error is the browser's own message, in the user's language.
for: Write a word or a text
is: <label class="field">
also: input, textarea, select, date, password, show password, code, otp
platform: base-select, field-sizing, :user-invalid, typed attr()
touch: Tap and type
cursor: Click and type
keyboard: Tab and type
clash: `autosubmit` without `maxlength`: the field is never full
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

## A code from a message

```html demo
<form method="post" action="/enter" async style="max-inline-size: 24rem">
  <label class="field">Code from the message
    <input class="code" name="code" maxlength="6" inputmode="numeric" autocomplete="one-time-code" autosubmit>
  </label>
</form>
```

`class="code"` is one real field that looks like cells, so paste and autofill from a message just work. Of `123 456`, `123-456` and `Your code is 123456` it keeps the digits, with `inputmode="text"` letters too.

`autosubmit` sends the form when the last character is in. The number pad of an iPhone has no Enter. It works on any field with a `maxlength`.

## A password

```html demo
<div class="field" style="max-inline-size: 24rem">
  <label for="password">Password</label>
  <div class="row">
    <input class="grow" id="password" type="password" value="Naoshima-17" autocomplete="current-password">
    <button type="button" command="--toggle-password" commandfor="password">Show</button>
  </div>
</div>
```

The button keeps its words and gets `aria-pressed`, which a screen reader says. The password is hidden again when the form is sent, so the browser offers to save it.
