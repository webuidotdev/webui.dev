# number-field

A spinbutton over a text input. People type a number in their own notation (`1 234,5` in French, `١٢٫٥` in Arabic, `12 %` with a percent format); the element reads it, formats it back for the page's language and submits it in canonical form (`1234.5`) under its own `name`. Arrows step it, Page Up and Page Down (or Shift with the arrows) take large steps, Home and End go to `min` and `max`. Optional buttons step it and repeat while held; an optional scrub handle changes it as you drag sideways.

```html
<label for="quantity">Quantity</label>
<number-field name="quantity" min="1" max="99" value="1">
  <button data-part="decrement">−</button>
  <input id="quantity">
  <button data-part="increment">+</button>
</number-field>
```

- `value` (canonical, `''` when empty; the attribute is the default), `name`, `min`, `max`, `step` (values snap to it from `min`), `large-step` (10 steps), `required`.
- `format`: `Intl.NumberFormat` options as JSON, e.g. `{"style":"currency","currency":"EUR"}` or `{"style":"percent"}`.
- The input becomes `type="text"` with `role="spinbutton"`, `aria-valuenow`, `aria-valuetext` and the right keypad: numeric for whole numbers from zero up, decimal for fractions and formatted values, and the text keyboard when the value can go below zero (iOS keypads have no minus key). Put `name` on the element: the input shows formatted text.
- Typed text commits on blur or Enter. Text that holds no number stays for the person to fix and makes the field invalid (`badInput`).
- The buttons leave the tab order (the arrows do the same) and get "Increase" and "Decrease" in the page's language when they show only a sign.
- Native `input` and `change` events fire from the input for every change, typed or stepped.
- Commands `--increment` and `--decrement` (`data-steps` for several).

Pattern: [APG spinbutton](https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/).
