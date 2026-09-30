---
title: Floating sheet
description: A short prompt that floats clear of the screen edges, as tall as its content.
---

A floating sheet asks one short question without taking over the screen. It sits above the bottom edge with every corner rounded, is exactly as tall as what it says, and goes away with a swipe, a tap on the dimmed page or a choice.

::demo{pattern="floating-sheet" device="phone"}
::

## Built from

- A native [`<dialog>`](https://developer.mozilla.org/docs/Web/HTML/Element/dialog) opened with `command="show-modal"`.
- [`<sheet-view>`](/elements/sheet-view) with `detents="content"`, and `data-variant="floating"` on the panel: the skin's detached look, with margins and every corner rounded.
- A `method="dialog"` form: each button closes the sheet with its animation and sets `returnValue`.

## The code

The HTML and CSS are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add floating-sheet
```

Act on the choice when the dialog closes, and ask for the browser permission only after the person said yes:

```js
const prompt = document.getElementById('notifications-prompt')
prompt.addEventListener('close', async () => {
  if (prompt.returnValue === 'allow') await Notification.requestPermission()
  prompt.returnValue = ''
})
```

## Variants

- **More room around it.** Set `--sheet-floating-margin-override` on the dialog; the default is 8px plus the safe area.
- **Not dismissible by swiping.** `dismissible="false"` on `<sheet-view>` springs back from a swipe. Keep **Not now** so there is still a way out.
- **Over a desktop layout.** The panel stays at most 40rem wide and centered; set `--sheet-max-width-override` for a narrower card.

## Accessibility

- The dialog is named by its heading and described by the paragraph, so both are read when it opens.
- `autofocus` on the dialog puts focus on the dialog itself: the person hears the question before any button.
- The primary action says what it does ("Turn on notifications"); the alternative is a plain "Not now", not a guilt trip.
- The close button has a 44px hit area around its 30px circle.

## Motion

- The sheet rises in 500 ms on `--ease-drawer` and leaves the same way in 375 ms; the page dims with it.
- Under reduced motion it appears and disappears at once.

## Platform

::tiers{pattern="floating-sheet"}
::

## Learned from

Detached sheets with fully rounded corners come from iOS 26 and Family's wallet.
