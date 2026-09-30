---
title: Page sheet
description: A form that covers the page on phones and floats centered on wider screens.
---

A page sheet holds a whole small task, such as a new calendar event. On a phone it covers the page below a strip of it; on a tablet or a desktop it is a centered card. It rises from the bottom and swipes back down on both.

::demo{pattern="page-sheet" device="tablet"}
::

## Built from

- A native [`<dialog>`](https://developer.mozilla.org/docs/Web/HTML/Element/dialog) opened with `command="show-modal"`, with `closedby="closerequest"` so a stray tap outside doesn't discard what was typed.
- [`<sheet-view>`](/elements/sheet-view) with one detent, `large`.
- The skin's `--sheet-size`, `--sheet-inset` and `--sheet-edge-radius` hooks: from 40rem the panel is at most 40rem tall, lifted to the middle of the viewport and rounded all round.
- A `method="dialog"` form with the [field](/design-system/components) component: **Add** checks the required fields, then closes the sheet.

## The code

The HTML and CSS are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add page-sheet
```

Save the event when the dialog closes with **Add**:

```js
const sheet = document.getElementById('new-event')
sheet.addEventListener('close', () => {
  if (sheet.returnValue === 'add') save(new FormData(sheet.querySelector('form')))
  sheet.returnValue = ''
})
```

## Variants

- **Keep it open while editing.** Add `dismissible="false"` to `<sheet-view>` once the form has changes, so a swipe can't discard them, and ask before **Cancel** throws them away.
- **Full screen on phones.** Set `--sheet-gap-override: 0px` on the dialog below 40rem to cover the whole screen.
- **A larger card.** Change `--page-sheet-height` and `--sheet-max-width-override` in the wide-screen rule.

## Accessibility

- The dialog is named by its heading. Focus goes to the first field, where people start typing.
- **Cancel** and **Add** are the first and last controls in the header, in reading order; **Add** is the one filled button.
- Required fields are marked after their label and explain what's missing next to the field once they've been touched.
- The header stays in view while the fields scroll, so the actions are always reachable.
- Fields use 16px text on touch screens, so iOS doesn't zoom into them.

## Motion

- The sheet rises in 500 ms on `--ease-drawer` and leaves in 375 ms, on phones and on wide screens alike, so the card always comes from and goes back to the same edge.
- Under reduced motion it appears and disappears at once.

## Platform

::tiers{pattern="page-sheet"}
::

## Learned from

Page and form sheets come from iPadOS, where the same sheet is a centered card on the large screen and a full sheet on the phone.
