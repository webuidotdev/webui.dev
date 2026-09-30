---
title: Split button
description: A primary action attached to a menu of its alternatives; choosing one makes it the primary action.
---

A primary action with its alternatives one click away: the main button runs the current method, and the arrow next to it opens a menu where the checked method is the current one. Choose another and the main button takes its label.

::demo{pattern="split-button" height="360" align="start" padding="48px"}
::

## Built from

- A `.button-group` of two solid buttons from the design system: one control with a seam.
- [`<dropdown-menu>`](/elements/dropdown-menu) with `menuitemradio` items, each a method and a line about what it does.
- A small script that copies the chosen item's label and `value` onto the main button.

## The code

The HTML, CSS and script are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add split-button
```

It writes `split-button.html`, `split-button.css` and `split-button.js` into `ui/split-button/`. Run the action from the main button:

```js
document.querySelector('.split-button-main').addEventListener('click', (event) => {
  merge(event.currentTarget.value)
})
```

## Variants

- **Run on choose.** When a choice should also run at once (for example "Save as draft"), call the action in the `select` listener instead of only updating the label.
- **Neutral.** Drop `data-variant="solid"` for a secondary action, such as "Download" with "Download as PDF" and "Download as CSV".
- **One line.** Remove the `<small>` descriptions for short, self-explanatory alternatives.

## Accessibility

- The group is named ("Merge pull request"), and the arrow button has its own name, "Merge options", so both are clear on their own.
- The alternatives are radio items: screen readers announce which one is current, and the menu checks exactly one.
- The main button's label changes only when the person chooses; nothing moves under their pointer.

## Motion

- The chevron stays put. A menu button's arrow says what the button does, and turning it on every open adds motion to an action people repeat many times.
- The menu grows out of the arrow button on a pointer open and appears at once from the keyboard, as every `dropdown-menu` does.

## Platform

::tiers{pattern="split-button"}
::

Load `webui.dev/polyfills` for browsers without invoker commands. Browsers without anchor positioning center the menu.

## Learned from

The merge button of code review tools, where the method you chose last stays the one the button runs.
