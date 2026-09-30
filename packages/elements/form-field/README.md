# form-field

Wires a label, hints, an error message and a counter to a native control, and shows validation messages at the right moment. User docs live in `apps/website/content/elements/form-field.md`; the behavior spec is `docs/specs/form-field.md`.

- **APG pattern:** none for fields; the markup follows the WAI forms tutorial on [user notifications](https://www.w3.org/WAI/tutorials/forms/notifications/)
- **Headless pattern:** B, enhance native children (docs/plan.md §3.2)
- **Status:** experimental

## Anatomy

```html
<form-field message-value-missing="Enter your email address">
  <label for="email">Email</label>                       <!-- gets `for` when it labels nothing -->
  <small data-part="hint">We'll send a link.</small>     <!-- any number; read with the control -->
  <input id="email" type="email" required>              <!-- the first form control inside -->
  <small data-part="error"></small>                      <!-- the element writes the message here -->
  <small data-part="counter"></small>                    <!-- optional, needs maxlength -->
</form-field>
```

- **The control** is the first form control in tree order: `input` (not hidden or a button type), `select`, `textarea`, or a form-associated custom element (its constructor's `formAssociated`). It may sit inside a wrapper such as `select-picker`. Undefined custom elements inside the field are awaited with `whenDefined()`, so `combo-box` takes over from its own `input` once it upgrades.
- **What people focus** (the target of the ARIA writes): the control itself; every radio of the control's group; or, for a form-associated element, the element its label points to inside it, else its first focusable descendant (combo-box's `input`), else the host.
- **Parts** belong to the nearest `form-field`, so fields can nest.

## Writes on author nodes

| Write | On | When |
|---|---|---|
| `id` | control, hints, error, counter | missing (`<field id>-control`, `-hint`, `-hint-2`, `-error`, `-counter`) |
| `for` | the label | it has none and labels nothing (a label is how a control gets its name) |
| `aria-describedby` | the focus target(s) | hints, error, counter, after the author's own ids, which stay first and are never removed |
| `aria-invalid="true"`, `aria-errormessage` | the focus target(s) | only while a message shows |
| `hidden` | the error part | only when the author hid it: it then follows the message |
| text | the error and counter parts | the element owns their text (not listed in contract §1.1; the spec says the element fills it) |
| custom validity | the control (`setCustomValidity()`) | messages from `validate` handlers and server errors, so the form blocks the submit |

On unmount the field takes its writes back: its ids leave `aria-describedby`, `aria-invalid` and `aria-errormessage` go, custom validity it set is cleared, and the error and counter parts get their text back. Generated `id`s and `for` stay (other code may point at them).

## Decisions

- **Timing mirrors user validity** (`:user-invalid`): a message is revealed when focus leaves the field after an edit (the whole field, so a button inside it doesn't count), on `change` for controls that commit on change (select, checkbox, radio, file, range, color, form-associated elements), on a submit attempt, or by `reportValidity()` on the field. After that it's live. `validate-on="input"` reveals on the first `input` (never mid-composition); `validate-on="submit"` only on a submit attempt. Form reset clears everything, unless a listener cancels the reset.
- **A submit attempt is told apart from a quiet check by `:user-invalid`.** `invalid` also fires for `checkValidity()` and `reportValidity()` on the form or the control, which must not mark fields nobody has used (`form.oninput = () => button.toggleAttribute('data-ready', form.checkValidity())`). Inside the `invalid` listener the control matches `:user-invalid` only for a submit attempt (a submit button, Enter, `requestSubmit()`), in all three engines. A form-associated element doesn't match it reliably (never in Chromium and WebKit, always in Firefox), so for one the native input inside it is asked instead (`:user-invalid, :user-valid`, which the attempt sets on every control of the form); one with no native input inside reveals on any `invalid`.
- **Checked again right before sending.** A `validate` rule can depend on state that changes without an event on the control, or a listener can be attached after the field started. One shared capture listener on `window` (`submit.ts`) asks every field of a form that is about to be sent to check again. If one now fails, the submit is cancelled before any other listener sees it (as the browser does for a failed constraint) and requested again in the next task, so the browser runs its own validation with the fresh messages: `invalid` events, focus on the first invalid control and the form recipe's summary. `novalidate` forms and `formnovalidate` buttons are left alone, as with native constraints.
- **A reveal waits for a press to end.** Focus leaves a field on `mousedown`. A message revealed right then pushes whatever is below the field down before `mouseup`, and the click misses it (a checkbox label or a button just below). When a primary button is down, the reveal runs once it's released (`mouseup`, `pointercancel`, `dragend`, or a key press), when the click's target is settled. Keyboard focus changes reveal at once. As a side effect, pressing a submit button leaves the reveal to the submit attempt, which is silent, instead of announcing the field being left.
- **Leaving is decided late when there is no `relatedTarget`.** Focus that moved to the page settles within a task; when the window loses focus, `document.activeElement` stays inside and nothing is revealed. `document.hasFocus()` isn't used: it's false in automation and inside unfocused frames.
- **`validate` fires on every check** (start, each edit, submit, the methods). `setMessage()` works only while the event is dispatching. Its message becomes the control's custom validity, so the form won't submit; the element clears only the custom validity it set, never the author's own. Cancelling the event leaves the message on screen as it is (the platform's `invalid` cancel stops the report, not the check).
- **Message order:** a `validate` message → the author's own `setCustomValidity()` message → the first failed flag's `message-*` attribute → text the author wrote in the error part → the browser's `validationMessage`.
- **Server errors:** `aria-invalid="true"` on the control plus text in the error part at start means the server rejected this value. It shows without animation or announcement, becomes custom validity (so the same value isn't sent again) and drops at the first edit. Error text *without* `aria-invalid` is a fallback message instead.
- **`aria-errormessage` is written as an id reference, not through `ariaErrorMessageElements`.** Assigning the property sets `aria-errormessage=""`, which axe 4.13 reports as a critical `aria-valid-attr-value` violation; the parts share one tree scope, so the IDREF is equivalent, and reading `ariaErrorMessageElements` still returns the error part. The error part is always in `aria-describedby` too: support for `aria-errormessage` is uneven, and axe requires the pair.
- **The counter is described** (in `aria-describedby`), so focusing a field reads "12 of 280". It counts UTF-16 code units, like `maxlength`. Announcements happen once each when the value crosses the threshold (the smaller of 20 and 10% of `maxlength`, at least 1) and when it reaches the limit, not per keystroke; deleting is quiet.
- **Announcements:** polite, once per reveal, and only when the person commits a value (leaving, `change`, the first `input` with `validate-on="input"`) or calls `reportValidity()`. With focus outside the field the label is prepended ("Email: …"). A failed submit is silent: the browser (or the form recipe) moves focus to the first invalid control, which reads its description. Without an error part every reveal is announced, submit included.
- **Localized strings** use an ICU MessageFormat subset (`format.ts`): `{name}` numbers via `Intl.NumberFormat` and `{name, plural, …}` via `Intl.PluralRules`, in the language of the nearest `[lang]`.
- **States:** `invalid` (a message shows), `valid` (revealed and valid, like `:user-valid`), `touched` (focus has left the field), `required`, `disabled`, `near-limit`, `at-limit`, and `ready` from two frames after start. The skin animates messages only in a ready field, so a message already on the page (server-rendered, or shown by `:user-invalid` before the element is defined or its code has loaded) never animates in.
- **Markup changes** are followed with a MutationObserver. Text changes are ignored and the value is checked again only when the control or its constraints changed, so a `validate` handler that rewrites a hint can't start a loop. A framework that re-renders `aria-describedby` on the control gets the field's ids added back after its own; the field's own writes are ignored.
- **Not handled:** values set from script fire no event; the field catches up on `focusin`, on reset, from the methods, on the next event, or right before a submit. Cross-field rules (a password confirmation) call the other field's `checkValidity()`. A `validate` rule that stops failing without an event keeps its message as custom validity until the next check, so the first submit after it is blocked (the `invalid` it fires checks again and clears it); call the field's `checkValidity()` when the answer changes.
- Without JavaScript the field is plain HTML; the skin reveals any message written in the error part with `:user-invalid`.
