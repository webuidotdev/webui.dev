---
title: Quantity stepper
description: A compact quantity control for a cart line, with minus and plus around a number people can also type, built on number-field.
---

The quantity on a cart line: round minus and plus buttons around the number. It stays a real field, so people type a quantity, use the arrow keys, or hold a button to repeat; the buttons switch off at the limits.

::demo{pattern="quantity-stepper"}
::

## Built from

- [`<number-field>`](/elements/number-field) with `min` and `max`, its two step buttons and the input; the form submits the quantity under the element's `name`.
- The element's override hooks for a pill shape (`--number-field-radius-override`) and a smaller height.
- A hidden "Quantity of" text joined with the line's name in `aria-labelledby`, so every field has a distinct name.

## The code

```sh
npx webui.dev add quantity-stepper
```

Offer a separate Remove button to take a line out: stepping to zero to delete is easy to do by accident.
