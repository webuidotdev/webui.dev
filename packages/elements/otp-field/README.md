# otp-field

A one-time code in one native input. Autofill (`autocomplete="one-time-code"`), paste and SMS (WebOTP, on Chrome for Android) fill it like any field, and screen readers read one field, not six boxes. The element keeps only the characters a code has (pasted spaces and dashes go), limits it to `length`, picks the keypad, and reports when it is complete. The skin draws the cells from `--otp-length` and `--otp-filled`.

```html
<label for="code">Verification code</label>
<otp-field length="6">
  <input id="code" name="code">
</otp-field>
```

- `length` (6), `characters="numeric|alphanumeric"` (alphanumeric codes are upper-cased), `autosubmit` (submits the form once complete).
- `complete` event: `{ code }`, once per distinct complete code; `:state(complete)` while it is.
- `:state(filling)` while WebOTP waits for an SMS; typing cancels it.
- The input gets `autocomplete="one-time-code"`, the right `inputmode`, `maxlength`, a `pattern` for validation, `dir="ltr"` and no spellcheck. Name it: the form submits the input.

Platform: `autocomplete="one-time-code"` (autofill from the system's messages on iOS and macOS), [WebOTP](https://developer.mozilla.org/docs/Web/API/WebOTP_API) where available.
