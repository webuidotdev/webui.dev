---
title: Settings list
description: Grouped settings rows with native switches, supporting text and value rows, built from the list component.
---

The settings screen people know from their phones: rows in inset groups under small headings, a switch at the end of each row that turns something on or off, and rows that open a sub-page with their current value and a chevron.

::demo{pattern="settings-list" device="phone"}
::

## Built from

- The [list component](/design-system/components#list) with `data-variant="inset"`: a whole row is one `<label>` or link, so a press anywhere on it acts.
- `<input type="checkbox" switch role="switch">`: Safari draws a native switch (with its haptic on iPhone), every engine announces a switch, and the base CSS draws the same switch where `switch` is unknown.
- A heading per group, tied to its `<section>` with `aria-labelledby`.

## The code

```sh
npx webui.dev add settings-list
```

## Switches apply at once

A switch says "this is on now", so save each change as it happens and tell people if saving fails. When changes should wait for a Save button, use plain checkboxes instead: a switch that does nothing until submit misleads.
