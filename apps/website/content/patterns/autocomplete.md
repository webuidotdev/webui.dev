---
title: Autocomplete
description: An airport field that suggests matches as you type, by city, name or code, with a description and the code on each row.
---

A text field that narrows a known list as you type: here airports, found by city, airport name or three-letter code. The best match is highlighted, so Enter picks it, and the field accepts only airports from the list.

::demo{pattern="autocomplete" height="520" align="start"}
::

## Built from

- [`<combo-box>`](/elements/combo-box) around a native `<input>`. It filters the options, ranks them, highlights the best match and submits the chosen airport's code as `from`.
- A `[data-part=field]` box with a plane icon and a clear button that runs the element's `--clear` command. The button hides while the field shows its placeholder.
- A `[data-part=popup]` around the list, so the "No airports match" message appears in the same floating surface as the results.
- The design system's `.field` for the label and the hint.

## The code

The HTML and CSS are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add autocomplete
```

Each airport is one option. The code is the value the form submits, `data-label` is what the field shows once chosen, and `data-keywords` holds the other names people type:

```html
<div role="option" data-value="VIE" data-label="Vienna (VIE)" data-keywords="wien schwechat austria">
  <span data-part="text">
    <span data-part="label">Vienna International</span>
    <span data-part="description">Vienna, Austria</span>
  </span>
  <span data-part="meta">VIE</span>
</div>
```

The description counts too: "austria" or "poland" finds the airports of that country.

## Variants

- **Free text.** Add `free` to `<combo-box>` when any answer is fine and the list only suggests, such as a job title or a street name.
- **Inline completion.** Add `aria-autocomplete="both"` to the input and the rest of the best match is typed for you, selected, as in a browser's address bar.
- **Thousands of options.** Don't ship them all: answer the `search` event from your server, as in [async search](/patterns/async-search).
- **A second field.** "Flying to" is the same markup with its own ids and `name="to"`.

## Accessibility

- The input is a combobox named by its label; the list takes the same name, and the hint describes the input.
- As you type, a polite announcement says how many airports match, or reads the empty message.
- Tallinn is unavailable (`aria-disabled="true"`): the arrows skip it and a click does nothing, and its description says why.
- The chosen airport has a checkmark, not just a color. Rows and the clear button grow to 44 px on touch screens.
- Keys follow the APG combobox: ↓ opens, Enter chooses, Escape closes and then clears.

## Motion

- A click on the field grows the list out of it, from `scale(0.95)` and transparent, in 200 ms with `--ease-out`, and a press outside closes it faster.
- Opening by typing, typing itself and closing on a choice are instant: keyboard-initiated actions never animate. The list's height changes at once with the results.
- Under reduced motion the list only fades.

## Platform

::tiers{pattern="autocomplete"}
::

Where anchor positioning is missing, the list opens below the field in the page instead of floating above it.

## Learned from

Flight search forms on airline and travel sites, and the list autocomplete examples in the ARIA Authoring Practices Guide.
