---
title: Swipe list
description: A mail-style list whose rows swipe to reveal actions, with a full swipe that deletes and a menu on every row as the alternative.
---

A list of messages you can triage with your thumb: swipe a row toward the end to mark it read, toward the start to flag, archive or delete it, or all the way to run the side's main action. Every row also has a menu with the same actions, for a tap or the keyboard.

::demo{pattern="swipe-list" device="phone" align="start"}
::

## Built from

- [`<swipe-actions>`](/elements/swipe-actions): each row is a native scroll-snap swipe with leading and trailing actions. `data-primary` marks what a full swipe runs, and the shared `name="inbox"` keeps one row open at a time.
- [`<dropdown-menu>`](/elements/dropdown-menu): the menu button in each row opens the same actions as a menu, through `commandfor` and `command="toggle-popover"`.
- Tones: each action's color comes from a tone class (`info`, `warning`, `accent`, `danger`), paired with its own text color, in every theme.
- A small script runs the actions for both paths, keeps the labels and the unread count in step, collapses removed rows and announces what happened.

## The code

The HTML, CSS and JavaScript are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add swipe-list
```

Load the script after the list:

```html
<script type="module" src="/ui/swipe-list/swipe-list.js"></script>
```

The script handles two events on the list, so a swipe, a tap on an action and a menu item all run the same code:

```js
list.addEventListener('action', (event) => {
  // A swipe or a tap on an action. Removing actions keep the row swiped away.
  if (run(item, event.detail.action)) event.preventDefault()
})
list.addEventListener('select', (event) => run(item, event.detail.item.value))
```

Replace the bodies of `toggle` and `remove` with calls to your server.

## Variants

- **Undo instead of gone.** Keep the removed row and its position, and show an undo button or a toast for a few seconds; put the row back with `insertBefore`, and set its `open` to `''`.
- **Fewer actions.** Drop the leading side for a list where nothing is "read". Two or three actions per side is the most a phone row holds comfortably.
- **No full swipe.** Add `full-swipe="false"` to rows where every action matters equally: the row stops at its actions and nothing runs until a tap.
- **Cards.** Give each `<swipe-actions>` a radius and a shadow and space the rows apart, as in the notifications example on the element page.

## Accessibility

- Swiping is never the only way (WCAG 2.5.7). Every row has a menu button named "Actions for" and the sender, with the same actions. Keyboard focus on an action opens its side, and Escape closes it.
- Each message is one link. Its name starts with "Unread," and "Flagged," when they apply, from visually hidden words next to the dot and the flag, so the marks are never color alone.
- Actions have visible labels under their icons. The read and flag labels change to what they will do next ("Unread", "Unflag").
- After archive or delete, focus moves to the next message if it was in the row, before the row goes inert, and a polite status says "Message archived" or "Message deleted". When the list is empty, a message says so.
- Under forced colors, the unread dot and the flag draw in the text color.
- The menu button has a 44px hit area on touch screens. Action slabs are full height and at least 76px wide.

## Motion

- Swipes are native scrolling with the browser's momentum. Letting go past halfway toward the far edge runs the full swipe; a fling that lets go short of that stops at the actions, however fast it was.
- Past that halfway point, the primary color sweeps across the other actions of its side (200 ms, `--ease-out`) and their labels fade, so you see what will happen before you let go.
- Icons and labels grow in as each action enters the row, bound to the scroll position, not a timer.
- Removed rows collapse in 200 ms (`--ease-out`, height and opacity) while the row stays swiped away. A removal from the keyboard doesn't animate: the row goes at once.
- Under reduced motion, labels fade instead of growing, a removed row fades where it is and the list closes up at once, and closing a row jumps.

## Platform

::tiers{pattern="swipe-list"}
::

Without scroll-driven animations (Firefox), labels sit still while you swipe. Without invoker commands (Safari before 26.2, Firefox before 144), load `webui.dev/polyfills` for the menu buttons.

## Learned from

The gestures and their order come from the swipe actions of mail apps on phones: the leading side for read, the trailing side for flag and delete, a full swipe for the main action, and one open row at a time. The scroll-snap mechanics follow the web platform's swipe-to-remove guidance.
