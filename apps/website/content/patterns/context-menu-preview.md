---
title: Context menu with preview
description: A long press lifts a message out of the conversation over the dimmed page, with its actions beside it; a right-click opens them at the pointer.
---

A conversation where each message has actions. On a phone, press and hold a message: it lifts out of the thread over the dimmed page, and its actions open beside it. Slide onto one and let go, or lift first and tap. With a mouse, right-click a message; with a keyboard, focus one and press Shift+F10.

::demo{pattern="context-menu-preview" device="phone" padding="0"}
::

## Built from

- [`<context-menu>`](/elements/context-menu) with a `[data-part="preview"]`, serving the thread through `for`. Each message is a target through `data-context-item`.
- The design system's tokens for the bubbles, `data-tone="danger"` on the destructive action, and the context menu skin for the lift, the scrim and the menu.

## The code

The HTML and CSS are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add context-menu-preview
```

It writes `context-menu-preview.html` and `context-menu-preview.css` into `ui/context-menu-preview/`. Run an action from the `select` event; `target` is the message:

```js
document.querySelector('context-menu[for="thread"]').addEventListener('select', (event) => {
  const message = event.detail.target
  // A right-click between messages, or on the day label, has no message.
  if (!message) return
  if (event.detail.value === 'copy') navigator.clipboard.writeText(message.textContent.trim())
  if (event.detail.value === 'delete') message.remove()
})
```

## Variants

- **Photos.** Make the grid's cells the targets and keep the platter's rounded corners, as in the [element's photo example](/elements/context-menu#long-press-with-a-preview).
- **Reactions.** Put a `role="group"` named "React" first, with a `menuitemcheckbox` per reaction and `data-keep-open`, so people can add several before the menu closes.
- **Without the preview.** Remove `[data-part="preview"]`: a long press then opens the menu under the pressed message, without dimming the page.

## Accessibility

- Only messages are targets: they carry `data-context-item`, so the day label isn't one.
- Every message is focusable, and Shift+F10 or the Menu key opens its actions under it on the first action. Escape closes them and returns focus to the message.
- The menu is named after the message it acts on. The copy in the preview is hidden from screen readers and inert, so the message isn't read twice.
- Actions in a context menu are hard to discover. Offer the important ones elsewhere too, for example swipe actions or a reply button.
- Message text stays selectable: the element turns selection and the iOS callout off only while a finger rests on the thread.

## Motion

- While the finger rests, the bubble sinks to `--press-scale` over 500 ms, the length of the long press.
- Then the page dims and blurs over 250 ms, and the copy lifts to 1.03× on the default spring (750 ms with the settle). The menu's fill and actions fade in beside it.
- Near the bottom of the screen the menu opens above the message. When there is room on neither side, the copy moves over, and a tall one shrinks.
- On close the copy settles back into the thread in 250 ms on `--ease-out`, the way it came, and the page clears.
- A right-click menu appears from the pointer corner in 125 ms; the keyboard opens it at once.
- Under reduced motion the copy crossfades in place instead of lifting or moving.

## Platform

::tiers{pattern="context-menu-preview"}
::

The preview's layout is computed by the element, so it needs no anchor positioning. Without `overlay` (Firefox, Safari) the menu's `::backdrop` leaves at once when it closes, so the skin fades a scrim of the menu's own while the copy settles back.

## Learned from

The press, lift and slide-to-pick come from the context menus of iOS, as in Messages and Photos. The quick menu at the pointer follows desktop context menus on macOS and Windows.
