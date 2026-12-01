---
title: Number field
description: A spinbutton over a text input that reads and writes numbers in the page's own notation, steps with keys, buttons and a scrub handle, and submits the canonical value.
tag: number-field
category: Forms
wave: W1
status: experimental
apg: https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/
---

`<input type="number">` can neither show `1 234,5` to a French reader nor accept it, and it drops anything it can't parse. `<number-field>` keeps a plain text input and does the number work around it: it reads what people type in their own notation (separators, native digits, a percent or a currency), formats it back for the page's language, and submits the canonical value (`1234.5`) under its own `name`. Arrows, Page Up and Page Down, Home and End step it, as do optional buttons (hold to repeat) and an optional scrub handle you drag sideways.

::demo{title="Quantity and price" height="240"}
```html
<form data-layout="stack">
  <div data-layout="cluster">
    <label for="demo-quantity">Quantity</label>
    <number-field name="quantity" min="1" max="99" value="1">
      <button data-part="decrement">−</button>
      <input id="demo-quantity">
      <button data-part="increment">+</button>
    </number-field>
  </div>
  <div data-layout="cluster" lang="fr">
    <label for="demo-price">Prix</label>
    <number-field name="price" min="0" step="0.01" value="1234.5" format='{"style":"currency","currency":"EUR"}'>
      <input id="demo-price">
    </number-field>
  </div>
</form>
```
::

## Anatomy

::anatomy{tag="number-field"}
```html
<label for="quantity">Quantity</label>
<number-field name="quantity" min="1" max="99" value="1">   <!-- the name goes here -->
  <button data-part="decrement">−</button>                <!-- optional, out of the tab order -->
  <span data-part="scrub" aria-hidden="true">↔</span>      <!-- optional: drag sideways -->
  <input id="quantity">                                    <!-- required: the spinbutton -->
  <button data-part="increment">+</button>                <!-- optional -->
</number-field>
```
::

- **Name the element, not the input.** The input shows formatted text; the element submits the number.
- **The input becomes a text spinbutton** with `aria-valuenow`, `aria-valuetext` (the formatted value) and the keypad that fits: numeric for whole numbers from zero up, decimal for fractions, and the full keyboard when the value can go below zero, since phone keypads have no minus key.
- **Typed text commits on blur or Enter.** Text that holds no number stays for the person to fix, and the field reports a bad input.
- **Buttons that show only a sign** get "Increase" and "Decrease" in the page's language, and point at the input with `aria-controls`.

## API

::api{tag="number-field"}
::

## Styling

| State | When |
| --- | --- |
| `:state(at-min)`, `:state(at-max)` | the value is at a limit; the matching button is disabled |
| `:state(scrubbing)` | a scrub drag is in progress |
| `:invalid`, `:valid` | the form validity: required, out of range, or a bad input |

The default skin draws one field-shaped box around the buttons and the input, centres the value when buttons flank it, and gives the scrub handle the resize cursor and `touch-action: none`.
