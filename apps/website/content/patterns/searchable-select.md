---
title: Searchable select
description: A time zone picker you can type into, grouped by region, that only accepts values from its list.
---

A select with a search field: open the whole list with the chevron, or type a city or a country to narrow it. The value is always one of the options, like a native select, so the form gets `Europe/Kyiv` while the field shows "Kyiv".

::demo{pattern="searchable-select" height="560" align="start"}
::

## Built from

- [`<combo-box>`](/elements/combo-box) in its default strict mode, with `value` as the default and `required`.
- A `[data-part=trigger]` chevron that toggles the list without taking focus from the field, and turns while it is open.
- Groups (`role="group"` named by a `[data-part=group-label]`) that hide when none of their time zones match.
- `data-keywords` with the cities and countries each zone covers, and the UTC offset in `[data-part=meta]`.

## The code

The HTML and CSS are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add searchable-select
```

The form submits `timezone`. A reset brings back `Europe/Kyiv`, the element's `value` attribute.

## Variants

- **Countries or currencies.** The same markup with flags as `[data-part=icon]` and the code in `meta`.
- **No trigger.** Leave the chevron out for a field that opens on click and on ↓ only.
- **A short list.** Under a dozen options that need no search, use a native select with [select-picker](/elements/select-picker).

## Accessibility

- The chevron is out of the tab order and named "Show time zones"; the field's keys do the same (↓ opens on the chosen zone, Alt+↓ opens without moving).
- Group names are read as you move into a group, and empty groups disappear from the list.
- Text that names no time zone goes back to the chosen one when you leave the field, so the form never sends a guess.
- `required` on the element blocks the submit while the value is empty, with the browser's own message on the field.

## Motion

- The list grows out of the field on a click and leaves faster; keyboard opens and choices are instant.
- The chevron turns in 200 ms; under reduced motion it flips at once.

## Platform

::tiers{pattern="searchable-select"}
::

## Learned from

Time zone pickers in calendar apps, and the select-like comboboxes of headless UI libraries.
