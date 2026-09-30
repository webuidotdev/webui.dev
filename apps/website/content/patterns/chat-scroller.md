---
title: Chat scroller
description: A conversation that keeps the latest message in view as messages and streamed text arrive, stops following when you scroll back, and offers a way back.
---

A conversation that stays on its latest message as new ones arrive, and as a reply streams into the last one. Scroll back to reread something and it stops following: your place holds while messages keep coming, and a "Jump to latest" button appears. Sending a message always brings you back.

::demo{pattern="chat-scroller" device="phone" padding="0"}
::

## Built from

- [`<scroll-area stick-to-bottom>`](/elements/scroll-area#chat-that-follows-new-messages): following new content, `:state(detached)` when you scroll back, and the `--jump` command.
- `role="log"`, so screen readers announce new messages politely.
- `field-sizing: content`, so the message field grows with what you type.
- A few lines of script for the composer and for focus: with a keyboard, Enter sends and Shift+Enter starts a new line, which a textarea can't do on its own. On touch screens, Enter adds a line and the Send button sends.

## The code

The HTML, CSS and JavaScript are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add chat-scroller
```

The button follows the scroll area, so a sibling selector shows it:

```css
.chat-messages:state(detached) + .chat-jump {
  visibility: visible;
  opacity: 1;
}
```

Add messages to `.chat-list` from your own code, and stream a reply by appending text to the last message; the area follows either way. Replace the append in `chat-scroller.js` with your own send. [Chat that follows new messages](/elements/scroll-area#chat-that-follows-new-messages) shows a reply streaming in.

## Variants

- **An unread count.** Listen for `detachedchange`, count the messages that arrive while `detail.detached` is true, and show the number in the button.
- **Logs and terminals.** The same area without bubbles: `role="log"`, a monospace font, and `stick-to-bottom`.
- **Inside a page.** The conversation fills the viewport (`100dvh`); give `.chat` its own height to use it in a panel.

## Accessibility

- `role="log"` announces each new message once, politely, and the log is named by the conversation's title.
- "Jump to latest" is hidden with `visibility`, so it is out of the tab order and the accessibility tree until it appears. It is a real button with visible text.
- The button hides again as soon as the conversation follows. If it had focus, the script first moves focus into the conversation (or to the message field when the conversation has links of its own), so keyboard and screen reader users keep their place instead of landing at the top of the page.
- Each bubble starts with a visually hidden sender, "You:" or the person's name, so the log announces who wrote each message; color and side show it on screen. The visible name above a group is hidden from screen readers, so it isn't read twice.
- The message field has a label (visually hidden) and the send button has an accessible name.
- Following never moves the content while a finger or a mouse button holds it, and pressing the button with a key jumps without animation.

## Motion

- The button rises in over 200 ms on `--ease-out` from `scale(0.95)` and 8px lower, and leaves in 150 ms.
- "Jump to latest" scrolls smoothly when clicked or tapped, instantly from the keyboard and under reduced motion. Under reduced motion the button only fades.
- New messages are kept in view before the frame paints, so streamed text never jitters.

## Platform

::tiers{pattern="chat-scroller"}
::

Without scroll anchoring (Safari before 27), the area still follows new content: it pins to the end after layout and before paint.

## Learned from

The follow-and-detach behavior follows messaging apps and chat assistants, and the stick-to-bottom work in libraries such as use-stick-to-bottom.
