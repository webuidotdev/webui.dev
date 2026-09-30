---
title: Select picker
description: A native select with rich options, groups and a clear command, styled the same everywhere. It uses the browser's customizable select where there is one, and an accessible fallback picker where there isn't.
tag: select-picker
category: Forms
wave: W1
status: experimental
apg: https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-select-only/
---

`<select-picker>` wraps a native `<select>` so its options can hold icons, avatars and descriptions. Chrome, Edge and Safari 27 draw the picker themselves (`appearance: base-select`); the element adds a clear command, loading states and repairs for markup that frameworks strip. Firefox gets an accessible picker built from the same options. Either way the `<select>` stays the form control: it submits, validates and fires the only `input` and `change` events you need. Touch screens keep the system picker unless you opt out.

::demo{title="Issue properties" height="460"}
```html
<section class="issue" aria-labelledby="issue-title">
  <header>
    <p class="issue-key">WEB-128</p>
    <h2 id="issue-title">Totals round twice at checkout</h2>
  </header>

  <div class="issue-props">
    <label for="status">Status</label>
    <select-picker class="status">
      <select id="status" name="status">
        <button><selectedcontent></selectedcontent></button>
        <option value="backlog">
          <svg data-part="icon backlog" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2.2 2"/></svg>
          Backlog
        </option>
        <option value="todo">
          <svg data-part="icon todo" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>
          Todo
        </option>
        <option value="progress" selected>
          <svg data-part="icon progress" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 4.5a3.5 3.5 0 0 1 0 7z" fill="currentColor"/></svg>
          In progress
        </option>
        <option value="review">
          <svg data-part="icon review" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 4.5a3.5 3.5 0 1 1-3.5 3.5H8z" fill="currentColor"/></svg>
          In review
        </option>
        <option value="done">
          <svg data-part="icon done" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m5.5 8.25 1.75 1.75 3.25-3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
          Done
        </option>
        <hr>
        <option value="canceled">
          <svg data-part="icon canceled" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m6 6 4 4m0-4-4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
          Canceled
        </option>
      </select>
    </select-picker>

    <label for="priority">Priority</label>
    <select-picker class="priority">
      <select id="priority" name="priority">
        <button><selectedcontent></selectedcontent></button>
        <option value="none">
          <svg data-part="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h1.5m2.75 0h1.5m2.75 0H13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
          No priority
        </option>
        <option value="urgent">
          <svg data-part="icon urgent" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2" width="12" height="12" rx="3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 5v3.5m0 2.5v.01" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg>
          Urgent
        </option>
        <option value="high" selected>
          <svg data-part="icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="9" width="3" height="4" rx="1" fill="currentColor"/><rect x="6.5" y="6" width="3" height="7" rx="1" fill="currentColor"/><rect x="11" y="3" width="3" height="10" rx="1" fill="currentColor"/></svg>
          High
        </option>
        <option value="medium">
          <svg data-part="icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="9" width="3" height="4" rx="1" fill="currentColor"/><rect x="6.5" y="6" width="3" height="7" rx="1" fill="currentColor"/><rect x="11" y="3" width="3" height="10" rx="1" fill="currentColor" fill-opacity=".25"/></svg>
          Medium
        </option>
        <option value="low">
          <svg data-part="icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="9" width="3" height="4" rx="1" fill="currentColor"/><rect x="6.5" y="6" width="3" height="7" rx="1" fill="currentColor" fill-opacity=".25"/><rect x="11" y="3" width="3" height="10" rx="1" fill="currentColor" fill-opacity=".25"/></svg>
          Low
        </option>
      </select>
    </select-picker>

    <label for="assignee">Assignee</label>
    <select-picker>
      <select id="assignee" name="assignee">
        <button><selectedcontent></selectedcontent></button>
        <option value="">
          <span data-part="avatar" data-initials="–" aria-hidden="true"></span>
          Unassigned
        </option>
        <option value="grace" selected>
          <span data-part="avatar" data-initials="GH" aria-hidden="true"></span>
          <span data-part="text"><span>Grace Hopper</span><span data-part="description">Payments</span></span>
        </option>
        <option value="katherine">
          <span data-part="avatar" data-initials="KJ" aria-hidden="true"></span>
          <span data-part="text"><span>Katherine Johnson</span><span data-part="description">Checkout</span></span>
        </option>
        <option value="alan">
          <span data-part="avatar" data-initials="AT" aria-hidden="true"></span>
          <span data-part="text"><span>Alan Turing</span><span data-part="description">Platform</span></span>
        </option>
      </select>
    </select-picker>
  </div>
</section>
```
```css
.issue {
  display: grid;
  gap: var(--space-4);
  inline-size: min(100%, 26rem);
  margin-inline: auto;
  padding: var(--space-5);
  border-radius: var(--radius-2xl);
  background: var(--color-bg-surface);
  box-shadow: var(--shadow-border), var(--shadow-1);
}

.issue header { display: grid; gap: var(--space-1); }
.issue-key { margin: 0; color: var(--color-text-secondary); font: var(--weight-medium) var(--text-caption) / 1 var(--font-mono); }
.issue h2 { margin: 0; font-size: var(--text-heading); text-wrap: balance; }

.issue-props {
  display: grid;
  grid-template-columns: 5.5rem 1fr;
  align-items: center;
  gap: var(--space-2) var(--space-3);
}

.issue-props label { color: var(--color-text-secondary); font-size: var(--text-control); }

/*
  Tint status icons on both paths: the options themselves where the browser draws the picker,
  and the fallback picker's copies, which only ::part() reaches (value- in the field).
*/
.status [data-part~="progress"], .status::part(progress), .status::part(value-progress) { color: var(--color-warning-solid); }
.status [data-part~="review"], .status::part(review), .status::part(value-review) { color: var(--color-info-solid); }
.status [data-part~="done"], .status::part(done), .status::part(value-done) { color: var(--color-success-solid); }
.priority [data-part~="urgent"], .priority::part(urgent), .priority::part(value-urgent) { color: var(--color-danger-solid); }
```
::

## Anatomy

::anatomy{tag="select-picker"}
```html
<label for="country">Country</label>              <!-- names the select, and the fallback picker -->
<select-picker>                                     <!-- picks the path, adds commands and states -->
  <select id="country" name="country" required>     <!-- the form control, on every path -->
    <button><selectedcontent></selectedcontent></button>   <!-- the field; added when missing -->
    <option value="" disabled selected>Choose a country</option>   <!-- placeholder: what --clear selects -->
    <option value="ua">
      <svg data-part="icon" aria-hidden="true">…</svg>  <!-- rich content, named with data-part -->
      Ukraine
    </option>
    <hr>                                             <!-- a separator -->
    <optgroup label="Asia"><legend>Asia</legend> … </optgroup>
  </select>
</select-picker>
```
::

- **The select is yours and stays in charge.** Its `name`, `value`, `required`, `disabled`, `form`, validation, reset and autofill all work as usual, on every path. The element never submits a value of its own and never fires events of its own.
- **Rich content goes inside `<option>`**: icons, flags, avatars, a description, a count. Keep it non-interactive, and make the option's text read well on its own: it is what screen readers announce, what typing matches, and all that the classic select shows (touch screens, forced colors, older browsers). Give decorative images `alt=""` and icons `aria-hidden="true"`. `aria-hidden` doesn't take text out of a classic select, so draw decorative letters with CSS: an avatar's initials go in `data-initials="GH"` on an empty `data-part="avatar"`, and the skin draws them. Don't reach for the `label` attribute here: the customizable select shows a labelled option's label instead of its content.
- **Name parts with `data-part`**, not classes. The skin knows `icon`, `avatar`, `text`, `description` and `meta`. On the fallback path the options are copied into the element's shadow root, where page classes don't reach; `data-part` names become part names there, so one vocabulary styles both paths.
- **`<button><selectedcontent>`** is the field of the customizable select. The browser copies the chosen option into it. If you leave it out, or a framework removes it while hydrating, the element adds it back.

## Examples

### Groups, a placeholder and clear

`<optgroup>` with a `<legend>` titles a group, `<hr>` separates options, and `disabled` options stay visible but can't be chosen. A disabled option with an empty value is a placeholder: it shows until someone chooses, and `--clear` returns to it. Add `hidden` to keep it out of the list. Point any button at the element with `commandfor` and `command="--clear"`.

::demo{title="Time zone" height="500" align="start"}
```html
<div class="field tz">
  <label for="tz">Time zone</label>
  <div class="tz-row">
    <select-picker id="tz-picker">
      <select id="tz" name="timezone" aria-describedby="tz-hint">
        <button><selectedcontent></selectedcontent></button>
        <option value="" disabled selected hidden>Choose a time zone</option>
        <optgroup label="Europe">
          <legend>Europe</legend>
          <option value="Europe/London">London <span data-part="meta">GMT/BST</span></option>
          <option value="Europe/Paris">Paris <span data-part="meta">CET</span></option>
          <option value="Europe/Kyiv">Kyiv <span data-part="meta">EET</span></option>
        </optgroup>
        <optgroup label="Americas">
          <legend>Americas</legend>
          <option value="America/New_York">New York <span data-part="meta">ET</span></option>
          <option value="America/Chicago">Chicago <span data-part="meta">CT</span></option>
          <option value="America/Los_Angeles">Los Angeles <span data-part="meta">PT</span></option>
        </optgroup>
        <optgroup label="Asia and Pacific">
          <legend>Asia and Pacific</legend>
          <option value="Asia/Tokyo">Tokyo <span data-part="meta">JST</span></option>
          <option value="Asia/Kolkata" disabled>Kolkata <span data-part="meta">Coming soon</span></option>
          <option value="Australia/Sydney">Sydney <span data-part="meta">AET</span></option>
        </optgroup>
      </select>
    </select-picker>
    <button type="button" data-variant="ghost" commandfor="tz-picker" command="--clear">Clear</button>
  </div>
  <small data-part="hint" id="tz-hint">Reminders go out at 9:00 in this time zone.</small>
</div>
```
```css
.tz { inline-size: min(100%, 22rem); margin-inline: auto; }
.tz-row { display: flex; gap: var(--space-2); }
.tz-row select-picker { flex: 1; }
```
::

### Descriptions and details

Put the label and a description in a `data-part="text"` wrapper, and a price or count in `data-part="meta"`. The list shows them all; the field shows only the label, the icon and the avatar, so it stays one line.

::demo{title="Plan" height="400" align="start"}
```html
<div class="field plan">
  <label for="plan">Plan</label>
  <select-picker>
    <select id="plan" name="plan">
      <button><selectedcontent></selectedcontent></button>
      <option value="hobby">
        <span data-part="text"><span>Hobby</span><span data-part="description">One project, community support</span></span>
        <span data-part="meta">Free</span>
      </option>
      <option value="pro" selected>
        <span data-part="text"><span>Pro</span><span data-part="description">Unlimited projects, preview deployments</span></span>
        <span data-part="meta">$20 a month</span>
      </option>
      <option value="team">
        <span data-part="text"><span>Team</span><span data-part="description">Shared billing, roles and audit log</span></span>
        <span data-part="meta">$45 a seat</span>
      </option>
      <option value="enterprise" disabled>
        <span data-part="text"><span>Enterprise</span><span data-part="description">Talk to sales to switch</span></span>
        <span data-part="meta">Custom</span>
      </option>
    </select>
  </select-picker>
</div>
```
```css
.plan { inline-size: min(100%, 22rem); margin-inline: auto; }
```
::

### Options that load

Set `loading` while options are on their way: the chevron turns into a spinner, the select is marked `aria-busy`, and `:state(loading)` is on for your own styles. A select with nothing to choose yet gets `:state(empty)`. Replace the options as usual; the field and the open list follow.

::demo{title="Dependent selects" height="380" align="start"}
```html
<div class="shipping">
  <div class="field">
    <label for="ship-country">Country</label>
    <select-picker>
      <select id="ship-country" name="country">
        <button><selectedcontent></selectedcontent></button>
        <option value="" disabled selected>Choose a country</option>
        <option value="ua">Ukraine</option>
        <option value="pl">Poland</option>
        <option value="jp">Japan</option>
      </select>
    </select-picker>
  </div>
  <div class="field">
    <label for="ship-city">City</label>
    <select-picker id="city-picker">
      <select id="ship-city" name="city">
        <button><selectedcontent></selectedcontent></button>
        <option value="" disabled selected>Choose a country first</option>
      </select>
    </select-picker>
  </div>
</div>
```
```css
.shipping {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
  gap: var(--space-4);
  inline-size: min(100%, 30rem);
  margin-inline: auto;
}
```
```js
const cities = {
  ua: ['Kyiv', 'Lviv', 'Odesa', 'Kharkiv'],
  pl: ['Warsaw', 'Kraków', 'Gdańsk', 'Wrocław'],
  jp: ['Tokyo', 'Osaka', 'Kyoto', 'Sapporo'],
}
const country = document.querySelector('#ship-country')
const picker = document.querySelector('#city-picker')
const city = document.querySelector('#ship-city')

// Stands in for a request to your server.
const fetchCities = (code) => new Promise((resolve) => setTimeout(() => resolve(cities[code]), 900))
// Only the latest request fills the list: a quick second change must not mix two countries.
let latest = 0

country.addEventListener('change', async () => {
  const request = ++latest
  // Keep the select's own <button>, where the browser has one.
  const button = city.querySelectorAll(':scope > button')
  const prompt = (text) => Object.assign(new Option(text, '', true, true), { disabled: true })
  city.replaceChildren(...button, prompt('Loading cities…'))
  picker.loading = true
  const names = await fetchCities(country.value)
  if (request !== latest) return
  city.replaceChildren(...button, prompt('Choose a city'), ...names.map((name) => new Option(name, name.toLowerCase())))
  picker.loading = false
})
```
::

### In a form

The select validates and submits like any select. `required` with a placeholder blocks the submit until someone chooses, the field turns red after they've interacted (`:user-invalid`), and the form's reset restores the first choice. Here `.field` shows the error message from CSS alone.

::demo{title="Checkout" height="460" align="start"}
```html
<form class="checkout">
  <div class="field">
    <label for="delivery">Delivery</label>
    <select-picker>
      <select id="delivery" name="delivery" required aria-describedby="delivery-hint">
        <button><selectedcontent></selectedcontent></button>
        <option value="" disabled selected>Choose a delivery speed</option>
        <option value="standard">
          <span data-part="text"><span>Standard</span><span data-part="description">Arrives in 3 to 5 working days</span></span>
          <span data-part="meta">Free</span>
        </option>
        <option value="express">
          <span data-part="text"><span>Express</span><span data-part="description">Arrives tomorrow if you order by 18:00</span></span>
          <span data-part="meta">$9</span>
        </option>
        <option value="pickup">
          <span data-part="text"><span>Pick up in store</span><span data-part="description">Ready in 2 hours at Market Street</span></span>
          <span data-part="meta">Free</span>
        </option>
      </select>
    </select-picker>
    <small data-part="hint" id="delivery-hint">You can change it until the order ships.</small>
    <small data-part="error">Choose a delivery speed.</small>
  </div>
  <div class="checkout-actions">
    <button type="submit" data-variant="solid">Continue to payment</button>
    <button type="reset" data-variant="ghost">Reset</button>
  </div>
  <output class="checkout-result" for="delivery"></output>
</form>
```
```css
.checkout { display: grid; gap: var(--space-4); inline-size: min(100%, 22rem); margin-inline: auto; }
.checkout-actions { display: flex; gap: var(--space-2); }
.checkout-result { color: var(--color-text-secondary); font: var(--text-caption) / 1.4 var(--font-mono); }
```
```js
const form = document.querySelector('.checkout')
const result = form.querySelector('.checkout-result')

form.addEventListener('submit', (event) => {
  event.preventDefault()
  result.textContent = `Submitted ${new URLSearchParams(new FormData(form))}`
})
form.addEventListener('reset', () => (result.textContent = ''))
```
::

### Touch screens

On phones and tablets the element leaves the select alone, so it opens the system picker: a wheel on iOS, a sheet on Android. It is familiar, fast to scroll, and sized for thumbs. Set `native-on-touch="false"` to use the customizable picker there too, for options whose images matter. The frame below can't fake a touch screen, so on a desktop both fields open the customizable picker. Open this page on a phone to compare them: the size opens the system wheel or sheet, the color opens the list with its swatches.

::demo{title="Native on touch" device="phone" height="560" align="start"}
```html
<div class="sizes">
  <div class="field">
    <label for="size-native">Size</label>
    <select-picker>
      <select id="size-native" name="size">
        <option>Small</option>
        <option selected>Medium</option>
        <option>Large</option>
        <option>Extra large</option>
      </select>
    </select-picker>
    <small data-part="hint">The system picker on touch screens.</small>
  </div>

  <div class="field">
    <label for="color">Color</label>
    <select-picker native-on-touch="false">
      <select id="color" name="color">
        <button><selectedcontent></selectedcontent></button>
        <option value="graphite" selected><span data-part="icon swatch graphite" aria-hidden="true"></span> Graphite</option>
        <option value="sage"><span data-part="icon swatch sage" aria-hidden="true"></span> Sage</option>
        <option value="clay"><span data-part="icon swatch clay" aria-hidden="true"></span> Clay</option>
        <option value="ocean"><span data-part="icon swatch ocean" aria-hidden="true"></span> Ocean</option>
      </select>
    </select-picker>
    <small data-part="hint">The customizable picker everywhere, to show each color.</small>
  </div>
</div>
```
```css
.sizes { display: grid; gap: var(--space-5); }

/* Swatches, on both paths. */
.sizes [data-part~="swatch"],
.sizes select-picker::part(swatch),
.sizes select-picker::part(value-swatch) {
  border-radius: var(--radius-full);
  box-shadow: inset 0 0 0 1px var(--color-border-image);
}
/* Product colors, not theme colors: they stay the same in light and dark. */
.sizes [data-part~="graphite"], .sizes select-picker::part(graphite), .sizes select-picker::part(value-graphite) { background: oklch(0.38 0.01 260); }
.sizes [data-part~="sage"], .sizes select-picker::part(sage), .sizes select-picker::part(value-sage) { background: oklch(0.72 0.06 145); }
.sizes [data-part~="clay"], .sizes select-picker::part(clay), .sizes select-picker::part(value-clay) { background: oklch(0.62 0.11 45); }
.sizes [data-part~="ocean"], .sizes select-picker::part(ocean), .sizes select-picker::part(value-ocean) { background: oklch(0.5 0.11 235); }
```
::

## API

::api{tag="select-picker"}
::

- **`native-on-touch`** (default on) keeps the system picker on coarse pointers. `native-on-touch="false"` turns it off.
- **`loading`** sets `:state(loading)` and `aria-busy="true"` on the select. An `aria-busy` you set yourself is left alone.
- **`placement`** places the fallback picker, in `position-area` keywords (`block-end span-inline-end` by default). It flips when there is no room, and shrinks to fit when there is none on either side. The customizable select is placed by the browser; style `::picker(select)` to change it.
- **Commands:** `--open`, `--close` and `--clear`, from any button with `commandfor`. `--open` moves focus to the field, so the keys work in the list at once. `--clear` selects the option with an empty value (or nothing when there is none) and fires `input` and `change` like a choice. `--open` can't open the browser's picker in Safari, which needs a click on the select itself; it focuses the select there instead.
- **Events:** the select's own `input` and `change`, once per choice. The element adds none.

## Styling

The default look lives in the `select-picker` skin. It draws the field like every other field of the design system and the list as a floating surface, on both paths, with the same tokens.

| State | When |
|---|---|
| `:state(native)` | The browser's customizable select is in use |
| `:state(fallback)` | The fallback picker is in use |
| `:state(open)` | The picker is open, on either path |
| `:state(instant)` | The picker opened from the keyboard (on the field or on a `--open` button), or closed on a choice: skip the animation |
| `:state(above)` | The browser flipped the customizable select's picker above the field: grow it from the bottom |
| `:state(loading)` | `loading` is on |
| `:state(empty)` | There is nothing to choose: no options, or only a placeholder |

Neither `native` nor `fallback` is on when the select stays the classic control: on touch screens with `native-on-touch`, with `multiple` or `size`, and in forced colors mode.

**Style rich content once per path.** Where the browser draws the picker, the options are your own elements: select them as usual. In the fallback picker they are copies inside the element's shadow root, reached through parts: `option` (with `selected`, `highlighted` and `disabled`), `group`, `group-label`, `separator`, `listbox`, `trigger`, `value` and `picker-icon`, plus every `data-part` name you use (prefixed with `value-` in the field). An extra `data-part` name is a hook for your own rules:

```css
.status [data-part~="done"],        /* the customizable select: your options and the field */
.status::part(done),                /* the fallback picker's list */
.status::part(value-done) {         /* the fallback picker's field */
  color: var(--color-success-solid);
}
```

Tune the skin with its override hooks, on the element or any ancestor:

| Custom property | Default |
|---|---|
| `--field-height-override`, `--field-padding-override`, `--field-radius-override` | the field tokens shared with inputs |
| `--select-picker-list-radius-override` | `--radius-xl` |
| `--select-picker-list-padding-override` | `--space-1` |
| `--select-picker-offset-override` | `--space-1`, the gap between field and list |
| `--select-picker-max-height-override` | `20rem`, then the list scrolls |
| `--select-picker-icon-size-override`, `--select-picker-avatar-size-override` | `1.25em`, `1.5rem` in the list; icons and avatars share a `1.25rem` box in the field |

**Motion.** The list grows out of the field, from `scale(0.95)` and transparent, in 200 ms with `--ease-out`, and leaves faster. Opening from the keyboard and closing on a choice are instant. Under reduced motion the list only fades. The list grows from the field's edge even after it flips above the field: the customizable select through `:state(above)`, the fallback picker through `--transform-origin`. Highlights don't fade: they follow the keys and the pointer at once, and the pointer moves the one highlight rather than adding a second.

## Accessibility

Both paths expose a labelled control that announces its value, a list of options with their selected and disabled states, and groups with their names. The fallback picker follows the APG select-only combobox.

::keyboard-map
---
keys:
  - keys: [Space]
    action: Opens the picker. In the open picker, chooses the highlighted option.
  - keys: [Enter]
    action: In the open picker, chooses the highlighted option and closes. In the fallback picker, it also opens a closed picker.
  - keys: [ArrowDown, ArrowUp]
    action: Open the picker without choosing, then move through the options. Disabled options are skipped, and the list stops at its ends.
  - keys: [Home, End]
    action: Move to the first or the last option.
  - keys: [PageUp, PageDown]
    action: Move ten options at a time (fallback picker).
  - keys: [Alt, ArrowUp]
    action: Chooses the highlighted option and closes (fallback picker).
  - keys: [Escape]
    action: Closes without choosing; focus stays on the field. A dialog around the picker stays open.
  - keys: [Tab]
    action: Closes the picker and moves on. In the fallback picker, it first chooses the option you moved to with the keys; opening the picker only to look leaves the value alone.
  - keys: [A–Z]
    action: Jumps to the next option that starts with the typed letters, opening the picker if it is closed.
---
::

- **Label the select** with `<label for>`, `aria-labelledby` or `aria-label`. The fallback picker's field and list take the same name, through ARIA element references, and mirror `aria-describedby`, `required`, `disabled` (also from a disabled fieldset) and the invalid state.
- **The option's text is its name.** Screen readers read what the option says, without its icons. Where the text alone would read badly, give the option an `aria-label`, and draw decorative letters with CSS (`data-initials`), not text.
- **Color is never the only cue.** The chosen option has a checkmark and a heavier weight, and invalid fields show a message.
- **Touch targets** grow to 44 px on coarse pointers. In forced colors mode the classic select comes back, drawn by the system.
- The picker is not a menu and holds no buttons or links. For search, several values or actions, use a combo box or a menu.

## Platform

::tiers{tag="select-picker"}
::

Chrome and Edge 135+ and Safari 27 draw the customizable select. Firefox gets the fallback picker, a separate chunk that loads only where it runs; it will go away once Firefox ships `appearance: base-select`. Without JavaScript, or before the element loads, the select works as a styled classic select, and older browsers show the options' text only.

## Patterns

::pattern-grid{category="forms"}
::
