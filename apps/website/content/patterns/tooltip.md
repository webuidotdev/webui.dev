---
title: Tooltip
description: Hints for a row of icon buttons that open after a short rest, then instantly as the pointer slides along, with each button's keyboard shortcut.
---

Short hints that name an icon button, show its keyboard shortcut and explain why an action is unavailable. Rest the pointer on one button and its hint opens; slide along the row and the next hints open at once, without waiting and without motion.

::demo{pattern="tooltip" height="320"}
::

## Built from

- [`<hint-popover>`](/elements/hint-popover): the hint, with `popover="hint"`, anchored to its button.
- `interestfor` on each button: an interest invoker that opens the hint on hover, keyboard focus and long press.
- `aria-keyshortcuts` on each button, which the hint turns into a platform-formatted shortcut.
- The design system's ghost icon buttons (`data-variant="ghost" data-icon-only`).
- `webui.dev/polyfills` where interest invokers are missing (Firefox and Safari), for the long press.

## The code

The HTML and CSS are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add tooltip
```

Change the timing on a hint:

```html
<hint-popover id="tooltip-undo" delay="700" close-delay="200">Undo</hint-popover>
```

## Variants

- **Below the button.** The hints sit above their buttons, so a long press on a touch screen doesn't hide them under the finger, and they flip below when there's no room. For a toolbar only ever used with a mouse, `placement="block-end"` keeps them below the row.
- **With an arrow.** Add `<span data-part="arrow"></span>` inside the hint. It points at the middle of the button, on whichever side the hint lands.
- **Longer help.** Hints wrap at 20rem. Override `--hint-max-width-override` for a wider bubble, but keep the text to a sentence. Anything with links or buttons belongs in a [hover card](/patterns/hover-card).
- **Your own shortcut markup.** Write `<span data-part="shortcut"><kbd>…</kbd></span>` in the hint and the element leaves it alone.

## Accessibility

- Every icon button has an `aria-label`. The hint repeats it for sighted people, and the element doesn't add it as a description when it only repeats the name, so screen readers don't read "Undo, Undo".
- A hint that adds information (the Share button's) becomes the button's accessible description.
- Keyboard focus opens the hint at once. Escape closes it and leaves focus where it was, and a dialog under it stays open.
- The pointer can move from the button into the hint without it closing, and the hint stays until the pointer or focus leaves (WCAG 1.4.13).
- The Share button uses `aria-disabled="true"`, not `disabled`, so it can still be focused and hovered and its hint can say why. Disabled buttons get no hint.
- Buttons are 40 px on desktop and 44 px on touch screens.

## Motion

- The first hint grows out of its button: `scale(0.97)` and opacity from the point closest to it, 125 ms on `--ease-out`. In Chromium it leaves in about 94 ms; other browsers close it at once, because they can't animate a popover out of the top layer yet.
- The next hints in the row, hints opened by keyboard focus and hints replaced by a neighbour appear and disappear instantly. A tooltip you see a hundred times a day shouldn't make you wait.
- Under reduced motion the first hint only fades.

## Platform

::tiers{pattern="tooltip"}
::

Where `popover="hint"` is missing (Safari), the hint behaves as a manual popover and the element closes the other hints itself. Where interest invokers are missing, hover and keyboard focus still work, and the polyfill adds the long press.

## Learned from

The instant opening after the first hint follows the delay groups of Base UI's tooltips and Emil Kowalski's writing on tooltip timing. The hoverable, dismissible and persistent rules come from WCAG 1.4.13.
