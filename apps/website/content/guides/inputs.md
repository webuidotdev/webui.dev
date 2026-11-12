---
title: Inputs
description: Pick the control from the data you need, then tell the browser what it is. The right keyboard, autofill and validation follow.
order: 3
---

Every field answers four questions. Answer them in the markup and the platform does the rest: phones show the right keyboard, password managers and autofill fill it in, and errors appear when they help.

1. **What kind of data?** `type`, or the element.
2. **How is it typed?** `inputmode` and `enterkeyhint`.
3. **What does the browser already know?** `autocomplete`.
4. **When is it wrong?** `required`, `min`, `pattern`, and a message that says the fix.

## Pick the control

| You need | Use | Why |
| --- | --- | --- |
| A short text | `<input type="text">` | |
| Longer text | `<textarea>` | Grows with its content (`field-sizing: content` in the base). |
| An email | `<input type="email">` | Email keyboard, built-in format check. |
| A phone number | `<input type="tel">` | Phone keypad. Numbers vary by country: don't force a pattern. |
| A web address | `<input type="url">` | URL keyboard, format check. |
| A search | `<input type="search">` in `<search>` | Clear button, Search key, a landmark. |
| A number you type, such as a code or a card | `<input type="text" inputmode="numeric">` | Digits keypad, no spinner, no rounding, leading zeros kept. |
| An amount you adjust | [`<number-field>`](/elements/number-field) | Steps, scrubbing, locale formatting. |
| A value in a range, roughly | `<input type="range">`, [`<range-slider>`](/elements/range-slider) | Fast to drag. Pair a wide range with a field for precision. |
| A one-time code | [`<otp-field>`](/elements/otp-field) | Fills from SMS and email, paste spreads across boxes. |
| A password | `<input type="password">` | Password managers recognize it. Never block paste. |
| A date or time | `<input type="date">`, `type="time"` | The system picker, in the person's locale. |
| One of 2–5 options | Radios | Every choice visible, one tap. |
| One of 6–15 | `<select>`, [`<select-picker>`](/elements/select-picker) | Compact; the system picker on phones. |
| One of many, or searchable | [`<combo-box>`](/elements/combo-box), or `<datalist>` for suggestions | Type to filter instead of scrolling. |
| Several of a few | Checkboxes | |
| Several of many | Filter chips, or a multiple [`<combo-box>`](/elements/combo-box) | |
| On or off, applied at once | `<input type="checkbox" switch>` | A setting that takes effect immediately. |
| On or off, sent with the form | A checkbox | Nothing happens until the form is submitted. |
| A color | `<input type="color">` | |
| A file | `<input type="file" accept="…">` | `capture` opens the camera on phones. |

A field that holds a value is **Ask** in the [method](/method/jobs). A button that starts something is Offer, even when it looks like a toggle.

## Tell the browser what it is

### Autofill

`autocomplete` names the data, so the browser fills it from what it knows. It is the biggest speed-up a form can get, and it costs one attribute.

| Field | `autocomplete` |
| --- | --- |
| Full name, first, last | `name`, `given-name`, `family-name` |
| Email, phone | `email`, `tel` |
| Sign-in name | `username`; with passkeys, `username webauthn` |
| Password at sign-in, at sign-up | `current-password`, `new-password` |
| Code from SMS or email | `one-time-code` |
| Street, city, postal code, country | `street-address` (or `address-line1`, `address-line2`), `address-level2`, `postal-code`, `country-name` |
| Card name, number, expiry, security code | `cc-name`, `cc-number`, `cc-exp`, `cc-csc` |
| Birthday | `bday` |
| Company, job title | `organization`, `organization-title` |

- Prefix with `shipping` or `billing` when a form has two addresses: `autocomplete="shipping postal-code"`.
- Use `off` only for data the browser should never store or suggest, such as a captcha. Sign-in forms ignore it, and it only slows people down.
- Give every field a meaningful `name`; autofill and password managers read it too.

### Keyboard

`inputmode` picks the on-screen keyboard without changing what the field accepts. `enterkeyhint` labels the Enter key with what it does.

| `inputmode` | Keyboard | For |
| --- | --- | --- |
| `numeric` | Digits | Codes, card numbers, quantities |
| `decimal` | Digits and a separator | Amounts, measurements |
| `tel`, `email`, `url`, `search` | Matches the type | When the type can't be set |
| `none` | None | A field with its own picker |

`enterkeyhint`: `next` between fields, `done` on the last one, `search`, `send` for a message, `go` to open something.

### Spelling, case and language

For codes, emails, usernames and identifiers, turn off what helps prose and hurts data:

```html
<input name="username" autocomplete="username" spellcheck="false" autocapitalize="off" translate="no">
```

For text people write in any language, `dir="auto"` follows their script, and `dirname` sends the direction with the form:

```html
<textarea name="comment" dir="auto" dirname="comment.dir"></textarea>
```

## Label, hint, placeholder

- **Every control has a visible label.** Clicking it focuses the control. A placeholder is not a label: it disappears as soon as people type.
- **Hints go above the control**, between the label and the field, so they're read before typing starts and don't move when an error appears below.
- **A placeholder is an example**, never an instruction: `name@example.com`, not "Enter your email".
- **Mark what's required** with `required`. The design system adds the visual marker; screen readers announce the attribute.

## Validation that helps

- **Check when people are done, not while they type.** `:user-invalid` only matches after a field was changed and left, or after a submit. [`<form-field>`](/elements/form-field) times its messages the same way.
- **Say the fix.** "Enter a date after today", not "Invalid date". Name the field and the constraint: "Code must be 6 digits."
- **Keep the submit button enabled.** On submit, move focus to the first invalid field. For long forms, add an [error summary](/guides/forms#error-summaries).
- **Never block typing or paste**, and trim what was pasted.

## Size and touch

- Text in fields is at least 16px on touch screens, so phones don't zoom in. The design system does this for you.
- Targets are at least 44px on touch screens and 24px with a mouse, labels included.
- Never disable zoom.

## Submitting

- **Enter submits.** In a text area, Enter adds a line; <kbd>⌘</kbd> or <kbd>Ctrl</kbd> + <kbd>Enter</kbd> submits.
- **Label the button with what it does**: "Save address", not "Submit".
- **Show progress only when it's slow.** Show a busy state after about 200 ms, keep it for at least 400 ms, and keep the button's label.
- **Warn before leaving** a form with unsaved changes.

::demo{title="Shipping address" height="560" align="start"}
```html
<form data-layout="stack" style="max-inline-size: 28rem">
  <label>Full name
    <input name="name" autocomplete="shipping name" required enterkeyhint="next">
  </label>
  <label>Street address
    <input name="street" autocomplete="shipping street-address" required enterkeyhint="next">
  </label>
  <div data-layout="switcher" style="--threshold: 20rem">
    <label>Postal code
      <input name="postal" autocomplete="shipping postal-code" inputmode="numeric" spellcheck="false" required enterkeyhint="next">
    </label>
    <label>City
      <input name="city" autocomplete="shipping address-level2" required enterkeyhint="next">
    </label>
  </div>
  <label>Phone
    <input type="tel" name="phone" autocomplete="shipping tel" placeholder="+1 555 010 0100" enterkeyhint="done">
  </label>
  <button data-variant="solid">Save address</button>
</form>
```
::

[Forms](/guides/forms) covers fields, messages, choices and error summaries with the elements.
