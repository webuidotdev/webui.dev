---
title: One-time code field
description: A one-time code in one native input that autofill, paste and SMS can fill, keeping only the characters a code has and reporting when it is complete.
tag: otp-field
category: Forms
wave: W1
status: experimental
apg: https://www.w3.org/WAI/ARIA/apg/practices/names-and-descriptions/
---

Six separate boxes break autofill, paste, the iOS and macOS code suggestion, IME and screen readers, which read six fields. `<otp-field>` keeps one native input with `autocomplete="one-time-code"`, so all of those work, and draws the cells in the skin from two numbers it publishes: `--otp-length` and `--otp-filled`. It keeps only the characters a code has (pasted spaces and dashes go), limits the length, picks the keypad, and fills the field from an SMS through WebOTP where the browser supports it.

::demo{title="Verification code" height="220"}
```html
<form data-layout="stack">
  <label for="demo-code">Verification code</label>
  <otp-field length="6">
    <input id="demo-code" name="code" aria-describedby="demo-code-hint">
  </otp-field>
  <p id="demo-code-hint">Six digits from the message we sent.</p>
</form>
```
::

## Anatomy

::anatomy{tag="otp-field"}
```html
<label for="code">Verification code</label>
<otp-field length="6" characters="numeric">   <!-- or alphanumeric -->
  <input id="code" name="code">               <!-- the one field: label and name it -->
</otp-field>
```
::

- **One field, one label.** Describe the code's length in a hint with `aria-describedby`; the cells are drawing only.
- **The input submits the code.** Give it the `name`; the element sets `maxlength`, `inputmode`, `pattern`, `dir="ltr"` and turns spellcheck off.
- **`autosubmit`** submits the form as soon as the code is complete, the way most sign-in flows do.

## API

::api{tag="otp-field"}
::

## Styling

| State or property | What |
| --- | --- |
| `:state(complete)` | the code has all its characters |
| `:state(filling)` | WebOTP is waiting for an SMS; typing cancels it |
| `--otp-length`, `--otp-filled` | the code's length and how many characters it has, for drawing cells |

The default skin centres each character in a cell (`--otp-field-cell-override`, `--otp-field-gap-override`) with a line under every cell, an accent line under the cell that takes the next character while the field has focus, and accent lines when the code is complete. In forced colors it falls back to one underline.
