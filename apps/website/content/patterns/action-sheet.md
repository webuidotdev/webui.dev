---
title: Action sheet
description: The actions for one item. A compact list anchored to its button on wide screens, two floating groups rising from the bottom edge on phones.
---

The actions you can take on one item: on a phone, two floating groups that rise from the bottom edge, with Cancel under the thumb; with a pointer, a compact list anchored to the button.

::demo{pattern="action-sheet" device="phone"}
::

## Built from

- [`<pop-over>`](/elements/pop-over) with `adaptive="(width < 40rem)"`: the same panel is an anchored list or a sheet.
- The skin's override hooks: in the sheet the panel turns transparent (`--pop-over-background-override`, `--pop-over-sheet-shadow-override`) so the two groups float on their own.
- Invoker commands: every action is a button with `commandfor` and `command="hide-popover"`, so choosing one closes the sheet without a script.

## The code

The HTML and CSS are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add action-sheet
```

Run each action from its own `click` listener; the command closes the sheet at the same time.

```js
document.querySelector('#photo-actions [data-tone="danger"]').addEventListener('click', () => {
  // Ask first: open the alert-dialog pattern, then delete.
})
```

## Variants

- **Without a title.** Remove `.action-sheet-title` and name the panel with `aria-label` instead.
- **A sheet everywhere.** Set `adaptive="all"` to keep the sheet on wide screens too.
- **Anchored above.** `placement="block-start span-inline-start"` opens the list above the button, for triggers near the bottom of the page.

## Accessibility

- The trigger is an icon button with a name ("Photo options") and gets `aria-expanded`. The panel is a non-modal dialog named by the item it acts on.
- Every action is a native button, reached with Tab. For long lists, or where people expect arrow keys and typeahead, use `<dropdown-menu>`.
- Cancel exists only in the sheet, where it is the obvious way out; Escape, a tap on the dimmed page and dragging the sheet down close it too. With a pointer, Escape and a press outside close the list.
- The destructive action is last, marked with `data-tone="danger"` in text, not color alone: its label says what it does.
- Rows are at least 52px tall in the sheet, well over the 44px touch target.

## Motion

- The sheet rises in 500 ms on `--ease-drawer` and leaves the same way in 375 ms; the page dims with it, following the finger while it is dragged.
- With a pointer the list grows out of the button: `scale(0.95)` and opacity, 200 ms on `--ease-out`, and leaves in 150 ms.
- Under reduced motion both only fade. Opening from the keyboard is instant.

## Platform

::tiers{pattern="action-sheet"}
::

Browsers without scroll-driven animations dim the page at once instead of following the drag.

## Learned from

The two floating groups and the separate Cancel come from iOS action sheets.
