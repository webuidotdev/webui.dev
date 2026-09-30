---
title: Rich select
description: A phone number field whose country code is a native select with flags and calling codes, showing the whole country in the list and only the flag and the code in the field.
---

A select whose options carry more than text: here a flag, the country's name and its calling code. The list shows all three, the field only the flag and the code, so the number beside it gets the room. It is still one native `<select>`: it submits, autofills and validates like any other.

::demo{pattern="rich-select" height="480" align="start"}
::

## Built from

- [`<select-picker>`](/elements/select-picker) around a native `<select>`. Chrome, Edge and Safari 27 draw the picker themselves (`appearance: base-select`); Firefox gets the element's fallback picker from the same markup.
- The design system's `.field` for the label, the hint and the error message, which appears once the number is invalid after you interact with it.
- Flags as inline SVG, marked `aria-hidden="true"`: the option's text already names the country.
- Option values are ISO country codes (`UA`), not calling codes. Calling codes repeat: +1 is both the United States and Canada, +44 the United Kingdom, Jersey and Guernsey. With repeated values, a restored form, a reset or autofill picks the first country with that code. Keep values unique and look the calling code up on the server.

## The code

The HTML and CSS are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add rich-select
```

Every option names its content with `data-part`, and the CSS styles each name on both paths:

```css
.rich-select-country selectedcontent [data-part~="name"], /* the browser's picker: the field */
.rich-select-country::part(value-name) {                   /* the fallback picker: the field */
  display: none;
}
```

The fallback picker copies your options into the element's shadow root, where page classes don't reach. `data-part` names become part names there, prefixed with `value-` in the field, so `::part()` is how you style them.

## Variants

- **People.** An avatar, the name and a role (`data-part="avatar"` and `description`, which the skin already styles), for assignees and reviewers.
- **Status and priority.** An icon per option, tinted with an extra `data-part` name such as `data-part="icon done"`, as on the [element page](/elements/select-picker).
- **Plans and shipping speeds.** A description under the label and a price in `data-part="meta"`; the field shows the label only.
- **Many options.** For more than a few dozen countries, or when people should type to filter, use a combo box instead: a select has typeahead, but no search field.

## Accessibility

- The select has its own name, "Country calling code", and sits with the number in a group named by the "Phone number" label.
- Each option's text reads well on its own ("Ukraine +380"): screen readers announce it, typing "p" jumps to Poland, and touch screens show it in the system picker.
- The flags are decoration, hidden from assistive technology, and keep their colors in forced colors mode.
- The field of the fallback picker follows the APG select-only combobox: arrows, Home and End, typeahead, Enter or Space to choose and Escape to close.

## Motion

- The list grows out of the field: `scale(0.95)` and opacity, 200 ms on `--ease-out`, and it leaves faster.
- Opening from the keyboard and closing on a choice are instant. Under reduced motion the list only fades.

## Platform

::tiers{pattern="rich-select"}
::

On phones and tablets the element keeps the system picker, which lists the options' text without flags. Add `native-on-touch="false"` to `<select-picker>` to show the flags there too.

## Learned from

Country pickers in checkout and sign-up forms such as Stripe's, and the customizable select demos by the Chrome team and Open UI.
