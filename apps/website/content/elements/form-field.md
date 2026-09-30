---
title: Form field
description: Wires a label, hints, an error message and a character counter to a native control, and shows validation messages once people have finished with a field.
tag: form-field
category: Forms
wave: W1
status: experimental
apg: https://www.w3.org/WAI/tutorials/forms/notifications/
---

`<form-field>` wraps a native `<input>`, `<select>` or `<textarea>` and its label, hints and message. It fills in the ids and `aria-describedby`, keeps quiet while someone is still typing, then shows the browser's constraint message, or your own, once they leave the field or submit. The control stays the form participant: validation is the browser's Constraint Validation API, so a failed constraint still blocks the submit and nothing reaches the server that the browser would reject.

::demo{title="Create an account" height="520"}
```html
<form class="card signup">
  <hgroup>
    <h2>Create your account</h2>
    <p>Type an incomplete address and press Tab.</p>
  </hgroup>

  <form-field
    message-value-missing="Enter your email address"
    message-type-mismatch="Enter an email address like name@example.com">
    <label>Email</label>
    <small data-part="hint">We'll send a confirmation link to this address.</small>
    <input name="email" type="email" required autocomplete="email" spellcheck="false">
    <small data-part="error"></small>
  </form-field>

  <form-field
    message-value-missing="Choose a password"
    message-too-short="Use 12 or more characters">
    <label>Password</label>
    <small data-part="hint">12 or more characters. A short sentence is easy to remember.</small>
    <input name="password" type="password" required minlength="12" autocomplete="new-password">
    <small data-part="error"></small>
  </form-field>

  <button data-variant="solid">Create account</button>
  <p class="signup-status" role="status"></p>
</form>
```
```css
.signup {
  --card-gap: var(--space-5);
  inline-size: min(100%, 24rem);
}

.signup hgroup {
  display: grid;
  gap: var(--space-1);
}

.signup hgroup > * {
  margin: 0;
}

.signup h2 {
  font-size: var(--text-heading);
  line-height: var(--leading-heading);
}

.signup hgroup p,
.signup-status {
  color: var(--color-text-secondary);
  font-size: var(--text-control);
}

.signup > button {
  align-self: flex-start;
}

.signup-status:empty {
  display: none;
}
```
```js
const form = document.querySelector('.signup')
const button = form.querySelector('button')

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (button.ariaBusy === 'true') return
  // The button stays enabled and shows a spinner beside its label while the request runs.
  button.ariaBusy = 'true'
  await new Promise((resolve) => setTimeout(resolve, 900))
  button.ariaBusy = null
  form.querySelector('.signup-status').textContent = 'Account created. Check your inbox for the confirmation link.'
})
```
::

## Anatomy

::anatomy{tag="form-field"}
```html
<form-field message-value-missing="Enter your email address">
  <label>Email</label>                        <!-- gets for="…" when it labels nothing -->
  <small data-part="hint">…</small>           <!-- any number, above or below the control -->
  <input type="email" required>              <!-- the first control; it gets an id -->
  <small data-part="error"></small>           <!-- the element writes the message here -->
  <small data-part="counter"></small>         <!-- optional: "12 of 280" for maxlength -->
</form-field>
```
::

- The control is the first form control inside the field: an `<input>`, `<select>` or `<textarea>`, also inside a [select picker](/elements/select-picker), or a form-associated custom element, such as the upcoming `<combo-box>`. For a radio group, every radio is described.
- Leave the error part empty. Text you do write there becomes the message for any failed constraint without a `message-*` attribute, and shows before JavaScript loads through `:user-invalid`.
- Put hints above the control when you can: autofill suggestions and phone keyboards cover what sits below it.

## Examples

### Password with rules

The rules are the hint, so screen readers read them with the field. A `validate` listener ticks them off as you type; the message itself still waits until you leave the field.

::demo{title="Password with rules" height="300" align="start"}
```html
<form-field class="password"
  message-value-missing="Choose a password"
  message-too-short="Use 12 or more characters"
  message-pattern-mismatch="Add a number or a symbol">
  <label>New password</label>
  <ul data-part="hint" class="rules" role="list">
    <li data-rule="length">12 or more characters</li>
    <li data-rule="mixed">A number or a symbol</li>
  </ul>
  <input name="password" type="password" required minlength="12" pattern=".*[\d\W_].*" autocomplete="new-password">
  <small data-part="error"></small>
</form-field>
```
```css
.password {
  inline-size: min(100%, 22rem);
}

/* role="list" keeps the list a list for Safari's VoiceOver once the markers go. */
.rules {
  gap: var(--space-2);
  padding: 0;
  list-style: none;
}

.rules li {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  transition: color var(--duration-hover) ease;
}

/* An open circle that fills with a check once the rule is met. */
.rules li::before {
  content: "";
  flex: none;
  inline-size: 1em;
  block-size: 1em;
  border: 1.5px solid currentColor;
  border-radius: var(--radius-full);
  transition: background-color var(--duration-hover) ease;
}

.rules li[data-met] {
  color: var(--color-success-text);
}

.rules li[data-met]::before {
  border-color: transparent;
  background-color: currentColor;
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath fill='%23000' d='M8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0Zm3.28 5.22a.75.75 0 0 0-1.06 0L7 8.44 5.78 7.22a.75.75 0 0 0-1.06 1.06l1.75 1.75a.75.75 0 0 0 1.06 0l3.75-3.75a.75.75 0 0 0 0-1.06Z'/%3E%3C/svg%3E") center / contain no-repeat;
}

@media (forced-colors: active) {
  .rules li[data-met]::before {
    background-color: CanvasText;
  }
}
```
```js
const field = document.querySelector('.password')
const rules = {
  length: (value) => value.length >= 12,
  mixed: (value) => /[\d\W_]/.test(value),
}

// `validate` fires on every check, including each keystroke.
field.addEventListener('validate', (event) => {
  const { value } = event.detail.control
  for (const rule of field.querySelectorAll('[data-rule]')) {
    rule.toggleAttribute('data-met', rules[rule.dataset.rule](value))
  }
})
```
::

### Character counter

With `maxlength` on the control, the counter shows "n of max" and turns amber in the last tenth (at most the last 20 characters). Screen readers hear "20 characters left" and "0 characters left" once each as the text crosses those points, not on every keystroke, and the count is part of the field's description.

::demo{title="Counter" device="phone" align="start"}
```html
<form class="compose">
  <form-field message-value-missing="Write something before you post">
    <label>Post</label>
    <textarea name="post" required maxlength="280" rows="5">Shipped the new onboarding today. The first screen now asks one question instead of five, and drop-off after sign-up fell by a third. Next: letting people skip the tour and pick it up later from the help menu, once they have found their way around the app on their own</textarea>
    <small data-part="error"></small>
    <small data-part="counter"></small>
  </form-field>
  <button data-variant="solid">Post</button>
</form>
```
```css
.compose {
  display: grid;
  gap: var(--space-4);
}

.compose > button {
  justify-self: end;
}
```
```js
const form = document.querySelector('.compose')

// Show the field's own message instead of the browser's bubble, and focus the first invalid field.
let first
form.addEventListener('invalid', (event) => {
  event.preventDefault()
  first ??= event.target
  setTimeout(() => {
    first?.focus()
    first = undefined
  })
}, true)

form.addEventListener('submit', (event) => event.preventDefault())
```
::

### Selects and choices

Selects, checkboxes and radios commit a value as soon as it changes, so their message shows right away. A required radio group shows its message on submit; the error lines up with the group, and the messages of a checkbox or a switch line up with its label text. The form cancels the browser's bubble, so each message shows once, in your words (see [On submit](#on-submit)).

::demo{title="Selects and choices" height="540" align="start"}
```html
<form class="order">
  <form-field message-value-missing="Choose a size">
    <label>Size</label>
    <select-picker>
      <select name="size" required>
        <option value="">Choose a size</option>
        <option>Small</option>
        <option>Medium</option>
        <option>Large</option>
      </select>
    </select-picker>
    <small data-part="error"></small>
  </form-field>

  <form-field message-value-missing="Choose how you want it delivered">
    <fieldset>
      <legend>Delivery</legend>
      <label><input type="radio" name="delivery" value="standard" required> Standard, 3–5 working days</label>
      <label><input type="radio" name="delivery" value="express"> Express, next working day</label>
    </fieldset>
    <small data-part="error"></small>
  </form-field>

  <form-field>
    <label><input type="checkbox" role="switch" name="gift"> Gift wrap</label>
    <small data-part="hint">We add a handwritten card. Free for orders over €50.</small>
    <small data-part="error"></small>
  </form-field>

  <form-field message-value-missing="Accept the terms of sale to place your order">
    <label><input type="checkbox" name="terms" required> I accept the terms of sale</label>
    <small data-part="hint">You can cancel for free within 14 days.</small>
    <small data-part="error"></small>
  </form-field>

  <button data-variant="solid">Place order</button>
</form>
```
```css
.order {
  display: grid;
  gap: var(--space-5);
  inline-size: min(100%, 24rem);
}

.order > button {
  justify-self: start;
}
```
```js
const form = document.querySelector('.order')

// Show the field's own message instead of the browser's bubble, and focus the first invalid field.
let first
form.addEventListener('invalid', (event) => {
  event.preventDefault()
  first ??= event.target
  setTimeout(() => {
    first?.focus()
    first = undefined
  })
}, true)

form.addEventListener('submit', (event) => event.preventDefault())
```
::

### Custom validation

A `validate` listener can report its own error with `detail.setMessage()`. The message becomes the control's custom validity, so the form won't submit with it. When an answer arrives later, as from a request, call the field's `checkValidity()` to check again. Try "ada", "grace" or "linus".

::demo{title="Username" height="260" scheme="dark"}
```html
<form-field id="username" class="username"
  message-value-missing="Choose a username"
  message-too-short="Use 3 or more characters"
  message-pattern-mismatch="Use lowercase letters, numbers and hyphens">
  <label>Username</label>
  <input name="username" required minlength="3" pattern="[a-z0-9\-]+" autocomplete="username" spellcheck="false" autocapitalize="none">
  <small data-part="hint">Your page: example.com/<b data-preview>you</b></small>
  <small data-part="error"></small>
</form-field>
```
```css
.username {
  inline-size: min(100%, 22rem);
}

.username [data-preview] {
  color: var(--color-text-primary);
  font-weight: var(--weight-medium);
}
```
```js
const field = document.getElementById('username')
const preview = field.querySelector('[data-preview]')
const taken = new Set(['ada', 'grace', 'linus', 'admin'])
const answers = new Map()
let pending

// A pretend request: the answer arrives a moment later.
const isTaken = (name) => new Promise((resolve) => setTimeout(() => resolve(taken.has(name)), 400))

field.addEventListener('validate', (event) => {
  const { control, validity, setMessage } = event.detail
  const name = control.value
  preview.textContent = name || 'you'
  // The browser's constraints (required, pattern, minlength) come first.
  if (!validity.valid) return
  if (answers.get(name)) setMessage(`${name} is taken: try another, like ${name}-studio`)
  if (answers.has(name)) return
  clearTimeout(pending)
  pending = setTimeout(async () => {
    answers.set(name, await isTaken(name))
    field.checkValidity()
  }, 300)
})
```
::

### Localized messages

You write the messages and counter texts in your page's language; numbers and plural forms follow the nearest `lang`. Here, in Ukrainian, the counter reads "1 478 з 1 500", and two more characters turn it amber. Screen readers then hear "Залишилося 20 символів", and later "Залишилося 2 символи" and "Залишився 1 символ": Ukrainian picks among three plural forms.

::demo{title="Ukrainian" height="420" align="start"}
```html
<form lang="uk" class="report">
  <form-field
    message-value-missing="Опишіть, що сталося"
    label-counter="{count} з {max}"
    label-remaining="{remaining, plural, one {Залишився # символ} few {Залишилося # символи} many {Залишилося # символів} other {Залишилося # символу}}">
    <label>Що сталося?</label>
    <small data-part="hint">Кроки, після яких з’являється помилка, допоможуть нам найбільше.</small>
    <textarea name="report" required maxlength="1500" rows="8">Після оновлення до версії 4.2 застосунок закривається, щойно я відкриваю звіт за минулий місяць. Кроки: 1) увійти в обліковий запис; 2) перейти до розділу «Звіти»; 3) обрати фільтр «Минулий місяць»; 4) натиснути «Показати». Екран на секунду стає білим, а потім застосунок зникає без жодного повідомлення. Якщо обрати поточний місяць, усе працює як слід, тож проблема, схоже, саме в даних за минулий період. Я спробувала перевстановити застосунок і вийти з облікового запису, але це не допомогло. Кеш застосунку я очистила, але після цього він лише довше запускається. На іншому телефоні з тим самим обліковим записом помилка така сама, отже, справа не в пристрої. У звіті за минулий місяць приблизно 1 200 операцій, серед них кілька повернень коштів у доларах і злотих. Можливо, застосунок не може обробити валюту, відмінну від гривні, бо до оновлення звіт відкривався, хоч і повільно. Телефон: Pixel 7, Android 14, мова системи українська, регіон Україна. Підключення стабільне, Wi-Fi і мобільний інтернет дають однаковий результат. Ще одна дрібниця: після перезапуску фільтр скидається на «Цей тиждень», і доводиться обирати період знову. Той самий фільтр у вебверсії працює правильно, і звіт за минулий місяць там відкривається за кілька секунд. Звіт мені потрібен для податкової декларації до кінця тижня, тому буду вдячна за будь-яку підказку, як отримати дані інакше, наприклад експортом у CSV. Скриншоти й запис екрана можу надіслати, якщо скажете куди. Дякую за допомогу</textarea>
    <small data-part="error"></small>
    <small data-part="counter"></small>
  </form-field>
  <button data-variant="solid">Надіслати</button>
</form>
```
```css
.report {
  display: grid;
  gap: var(--space-4);
  inline-size: min(100%, 26rem);
}

.report > button {
  justify-self: start;
}
```
```js
const form = document.querySelector('.report')

// Show the field's own message instead of the browser's bubble, and focus the first invalid field.
let first
form.addEventListener('invalid', (event) => {
  event.preventDefault()
  first ??= event.target
  setTimeout(() => {
    first?.focus()
    first = undefined
  })
}, true)

form.addEventListener('submit', (event) => event.preventDefault())
```
::

### Errors from the server

When the server rejects a value, render the page with `aria-invalid="true"` on the control and the message in the error part. The field shows it from the start, without animating, and keeps the form from sending the same value again. The first edit clears it.

::demo{title="Server error" height="240"}
```html
<form class="card signin">
  <form-field>
    <label>Email</label>
    <input name="email" type="email" required value="ada@example.com" aria-invalid="true" autocomplete="email">
    <small data-part="error">This email is already registered: sign in or use another address</small>
  </form-field>
  <button data-variant="solid">Create account</button>
</form>
```
```css
.signin {
  --card-gap: var(--space-5);
  inline-size: min(100%, 24rem);
}

.signin > button {
  align-self: flex-start;
}
```
```js
document.querySelector('.signin').addEventListener('submit', (event) => event.preventDefault())
```
::

A page that submits with `fetch()` gets its errors back as data. Keep them, report them from a `validate` listener while the value is the one that was sent, and show them with `reportValidity()`:

```js [signup.js]
const field = document.querySelector('form-field:has([name="email"])')
let rejected = { value: '', message: '' }

field.addEventListener('validate', (event) => {
  const { control, setMessage } = event.detail
  if (control.value === rejected.value) setMessage(rejected.message)
})

async function submit(form) {
  const response = await fetch(form.action, { method: 'post', body: new FormData(form) })
  if (response.status !== 422) return
  const { errors } = await response.json()
  rejected = { value: form.elements.email.value, message: errors.email }
  field.reportValidity()
}
```

## API

::api{tag="form-field"}
::

When a message shows, the text comes from the first of these that applies:

1. a `validate` listener's `setMessage()`;
2. your own `setCustomValidity()` message on the control;
3. the `message-*` attribute of the first failed constraint (`message-value-missing`, `message-type-mismatch`, `message-pattern-mismatch`, `message-too-short`, `message-too-long`, `message-range-underflow`, `message-range-overflow`, `message-step-mismatch`, `message-bad-input`);
4. text you wrote in the error part;
5. the browser's `validationMessage`, in the browser's language.

`checkValidity()` and `reportValidity()` on the form or the control check quietly: they fire `invalid`, but only a submit attempt reveals messages, as with `:user-invalid`. So `form.checkValidity()` can decide whether to enable something while people type without marking fields they haven't used yet. To reveal a field's message on purpose, call the field's own `reportValidity()`.

Right before a form is sent, every field checks again, so a `validate` rule counts even when its listener was attached late or its answer changed without an event on the control. If one now fails, the submit is stopped and the browser reports it like any failed constraint. With `novalidate` on the form, nothing is checked for you: call each field's `reportValidity()` in your submit handler to reveal the messages.

### On submit

On a failed submit the browser fires `invalid` on each invalid control, shows its own bubble on the first one, in its own words, and focuses it. The field has already written its message by then, so the bubble repeats it. Cancel the event on the form to keep one message, and move focus yourself:

```js
let first
form.addEventListener('invalid', (event) => {
  event.preventDefault()
  first ??= event.target
  setTimeout(() => {
    first?.focus()
    first = undefined
  })
}, true)
```

The [validated form](/patterns/validated-form) pattern goes further: it lists every message in a summary at the top of the form and moves focus there.

## Styling

The skin lays the parts out in one column, in the order you write them, with the error and the counter sharing the last row. A hint right under the label sits closer to it than to the control. The message appears with a short fade when focus has already moved on (after Tab or a submit), and at once while you type.

| State | When |
| --- | --- |
| `:state(invalid)` | A message shows. `aria-invalid="true"` is on the control at the same time. |
| `:state(valid)` | The person has interacted and the value is valid, like `:user-valid`. |
| `:state(touched)` | Focus has left the field at least once. |
| `:state(required)` | The control is required, including form-associated controls, which don't match `:required`. |
| `:state(disabled)` | The control is disabled, by itself or by a disabled fieldset. |
| `:state(near-limit)` | The value is in the last tenth of `maxlength` (at most the last 20 characters). |
| `:state(at-limit)` | The value reached `maxlength`, so typing does nothing. |
| `:state(ready)` | The field has been running for two frames. The skin animates messages only in a ready field, so one that was already on the page (from the server, or before the element loaded) doesn't animate in. |

| Skin token | Default | Override on any ancestor |
| --- | --- | --- |
| `--form-field-gap` | `var(--space-2)` | `--form-field-gap-override`: space between the parts |
| `--form-field-hint-gap` | `var(--space-1)` | `--form-field-hint-gap-override`: space between a label and the hint right under it |

The parts are your own elements, so style them directly:

```css
/* The label takes the error color while its field shows a message. */
form-field:state(invalid) > label {
  color: var(--color-danger-text);
}

/* Mark optional fields instead of required ones. */
form-field:not(:state(required), :has(:required)) > label::after {
  content: " (optional)";
  color: var(--color-text-secondary);
  font-weight: var(--weight-regular);
}
form-field:state(required) > label::after {
  content: none;
}
```

## Accessibility

::keyboard-map
---
keys:
  - keys: [Tab, Shift+Tab]
    action: Leaves the field. If you changed it and it's invalid, its message appears and is announced with the field's name.
  - keys: [Enter]
    action: In a text field, submits the form. Invalid fields show their messages and the browser moves focus to the first one.
---
::

- The control is described by its hints, its error and its counter, in that order, after any `aria-describedby` ids you set yourself.
- `aria-invalid="true"` and `aria-errormessage` are set only while a message shows, so nobody hears "invalid" on a field they haven't used yet.
- Messages are announced politely once, when you commit a value: on leaving the field, on changing a select or checkbox, or as you type with `validate-on="input"`. A failed submit is not announced; focus moves to the first invalid field, which reads its message.
- The required marker is decoration: the control's `required` is announced, so the marker has empty alternative text.
- The message never relies on color alone: an icon leads it, and the control gets a red border. In forced colors mode the icon remains and the border gets heavier.
- A message that would appear while a mouse button or finger is still down waits until it's released, so the field doesn't push the checkbox or button you're clicking out from under the pointer.
- Under reduced motion the message fades in without moving.
- Keep the submit button enabled. Disabled buttons don't explain what's missing; a failed submit does.

## Platform

::tiers{tag="form-field"}
::

## Patterns

::pattern-card{name="validated-form"}
::
