---
title: Hover card
description: A preview of a person or a link that opens on hover, keyboard focus or a long press, and that the pointer can move into.
---

A preview of what a link leads to, shown when you rest the pointer on it, focus it with the keyboard, or press and hold it on a touch screen. The pointer can move into the card, and its links and buttons work.

::demo{pattern="hover-card" height="520" align="start" padding="48px"}
::

## Built from

- [`<pop-over>`](/elements/pop-over) with `popover="hint"`, opened by an interest invoker: `interestfor` on the link.
- `webui.dev/polyfills` where interest invokers are missing (Firefox and Safari). The element adds the long press on touch screens in every browser.
- The design system's avatar, and a dotted underline that says the link has more behind it.

## The code

The HTML and CSS are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add hover-card
```

Change the delays on the trigger:

```css
.hover-card-trigger {
  --interest-delay-start: 600ms; /* before it opens */
  --interest-delay-end: 300ms;   /* before it closes, once the pointer leaves */
}
```

## Variants

- **A link preview.** Put the page's title, a short excerpt and its domain in the card instead of a profile.
- **Below the text.** `placement="block-end span-inline-end"`, for triggers near the top of the page. It flips on its own when there is no room.
- **With a button trigger.** `interestfor` works on buttons too, for example an avatar in a toolbar.

## Accessibility

- The card follows WCAG 1.4.13: the pointer can move into it, Escape dismisses it, and it stays until the pointer or focus leaves.
- Keyboard focus on the link opens it; Tab moves on as usual, and the card's own links are reachable after the trigger.
- Browsers with interest invokers link the card to the trigger with `aria-details`, and so does the element where they are polyfilled, so screen readers can reach it on demand.
- The link works on its own, and nothing lives only in the card. On touch screens a long press opens the card; a tap still follows the link.

## Motion

- The card grows out of the link: `scale(0.95)` and opacity from the point closest to it, 200 ms on `--ease-out`, and leaves in 150 ms.
- Opening from keyboard focus is instant. Under reduced motion it only fades.

## Platform

::tiers{pattern="hover-card"}
::

Without `popover="hint"` (Safari) the card behaves as a manual popover; the element still closes it on Escape and on a press outside.

## Learned from

The delays, and the card that stays open while the pointer travels into it, follow preview cards in component libraries such as Base UI, and Emil Kowalski's writing on hover interactions.
