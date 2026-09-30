---
title: Sheet
description: A share sheet that opens at half height, expands to full height and closes when you drag it down.
---

A sheet rises from the bottom edge for a task that belongs to the page behind it. This one opens at half height, grows to full height when you drag it up or scroll inside it, and closes when you drag it down, tap the dimmed page or press Escape.

::demo{pattern="sheet" device="phone"}
::

## Built from

- A native [`<dialog>`](https://developer.mozilla.org/docs/Web/HTML/Element/dialog) opened with `command="show-modal"`: modality, focus, Escape and `closedby="any"` come from the browser.
- [`<sheet-view>`](/elements/sheet-view) with `detents="medium large"`: the dialog becomes a sheet that rests at half and full height and follows the finger, the mouse, the wheel and the keyboard.
- A `[data-part="handle"]` button: the grabber, which steps between the detents on a press and with the arrow keys.
- A `method="dialog"` form: **Send** closes the sheet with its animation and sets the dialog's `returnValue`.
- The [avatar](/design-system/components) and [button](/design-system/components) components, and the `sheet-view` skin for the panel, the grabber and the scrim.

## The code

The HTML and CSS are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add sheet
```

Read the choice when the dialog closes. Escape, a swipe and a tap outside leave `returnValue` as it was, so reset it each time:

```js
const dialog = document.getElementById('share-album')
dialog.addEventListener('close', () => {
  if (dialog.returnValue === 'send') send(new FormData(dialog.querySelector('form')))
  dialog.returnValue = ''
})
```

## Variants

- **Opens full height.** Add `detent="large"` to `<sheet-view>` to open at the second detent; the sheet still offers half height.
- **As tall as its content.** `detents="content"` sizes the sheet to the panel, up to the full height. Remove the grabber: with one detent there is nothing to step through.
- **Custom heights.** Detents take lengths and percentages of the viewport: `detents="12rem 60% large"`.
- **Can't be swiped away.** `dismissible="false"` makes a swipe past the lowest detent spring back. Keep a visible way out, such as the close button.
- **Lists that grow first.** Give a long list `overflow: hidden` until the sheet reaches `large`, so a swipe up on it expands the sheet before it scrolls: `sheet-view:not([detent="large"]) .list { overflow: hidden }`.

## Accessibility

- The dialog is named by its heading (`aria-labelledby`), and `autofocus` on the dialog itself keeps the first focus from scrolling the sheet.
- Every way of closing has a keyboard or button equivalent: Escape, the close button, and **Send**.
- The grabber is a real button named "Resize sheet". A press steps to the next detent, ↑ and ↓ grow and shrink the sheet, Home and End jump to the smallest and largest, and each step is announced as a share of the screen ("50%"). This is the alternative to dragging that WCAG 2.5.7 asks for.
- The recipients are checkboxes inside a `fieldset` with a legend. A selected person gets a ring and a check mark, not a color change alone.
- Rows are 52px tall and the close button has a 44px hit area around its 30px circle.

## Motion

- The sheet rises in 500 ms on `--ease-drawer` and leaves the same way in 375 ms; the page dims with it and follows the finger while it is dragged.
- Moving between detents with a pointer uses the same curve. Releasing a mouse drag hands its speed to a spring, with a little bounce only after a flick.
- Steps from the keyboard happen at once. Under reduced motion every move is instant, but the sheet still follows the finger.

## Platform

::tiers{pattern="sheet"}
::

Without scroll-driven animations (Firefox), `sheet-view` scrubs the scrim from script, so it still follows the drag.

## Learned from

The detents, the grabber and the way a sheet hands scrolling to its content come from iOS sheets. Vaul and Silk showed how far native scrolling can carry a sheet on the web.
