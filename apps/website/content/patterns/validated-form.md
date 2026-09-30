---
title: Validated form
description: A sign-up form built from form-field, with messages that appear once a field is done and an error summary that takes focus after a failed submit.
---

A form that checks itself with native constraints, shows each message next to its field once you've finished with it, and after a failed submit lists every problem at the top, with a link to each field.

::demo{pattern="validated-form" device="phone" align="start"}
::

Leave a field you've changed, or press **Create account** with empty fields: each field writes its message under the control, and the summary takes focus. Follow a link in the summary to jump to that field.

## Built from

- [`<form-field>`](/elements/form-field) for each field: ids, descriptions, the timing of each message and its announcement.
- The [callout](/design-system/components) component in the danger tone for the summary, and the solid [button](/design-system/components) with `aria-busy` for the spinner.
- Native constraint validation: `required`, `type="email"`, `minlength`.

## The code

The demo above shows the HTML, CSS and script. Add them to your project with the CLI:

```sh
npx webui.dev add validated-form
```

Load `<form-field>` the way you load other elements (the autoloader, or `import 'webui.dev/form-field'`), then the script after the form:

```html
<script type="module" src="/ui/validated-form/validated-form.js"></script>
```

## Variants

### Without the script

Every field still shows its message and the browser still blocks the submit, moving focus to the first invalid field and showing its own bubble. The script only adds the summary and the busy button. Drop the `<section class="error-summary">` if you don't load it.

### Errors from the server

When the server rejects the form, render it again with `aria-invalid="true"` on each rejected control and the message in its error part. The field shows it at once, without animating, and keeps the form from sending the same value again until it changes:

```html
<form-field>
  <label for="account-email">Email</label>
  <input id="account-email" name="email" type="email" required value="ada@example.com" aria-invalid="true">
  <small data-part="error">This email is already registered: sign in or use another address</small>
</form-field>
```

A form sent with `fetch()` gets the errors back as data. Report each one from a `validate` listener while the value is still the one that was sent, then call `reportValidity()` on the field. The [form field](/elements/form-field#errors-from-the-server) page shows the code.

### Checks that need a server

Availability checks, such as a username that must be free, run in a `validate` listener: report the answer with `setMessage()` and call the field's `checkValidity()` when it arrives. See [custom validation](/elements/form-field#custom-validation).

## Accessibility

- Messages say how to fix the value, next to the field that failed, with an icon so color is never the only cue. `aria-invalid` and `aria-describedby` tell screen readers the same.
- Nothing is marked invalid before you've used a field. When you leave a field you changed, its message is announced with the field's name.
- After a failed submit, focus moves to the summary, which is a labelled region: screen readers read its heading and the list. Each link moves focus to its field and scrolls the whole field, label included, into view.
- The submit button stays enabled, so a failed submit can always explain what's missing. While the form is sending, the button keeps its label and shows a spinner beside it.
- Labels are visible, fields use `autocomplete`, and nothing blocks pasting, so password managers and autofill work.

## Motion

- A message fades in with a 4 px drop over 200 ms (`--duration-menu`, `--ease-out`) when it appears while focus is elsewhere, and at once while you're typing in the field.
- The summary fades in the same way. Focus moving to it is the signal either way, so under reduced motion both only fade.
- Nothing animates on the way out, and a server-rendered error never animates in.

## Platform

::tiers{pattern="validated-form"}
::

## Learned from

The error summary and the wording of the messages follow the research published by the GOV.UK Design System on error summaries and error messages. The timing of messages follows the platform's own `:user-invalid`.
