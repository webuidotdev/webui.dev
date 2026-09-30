---
title: Shelf
description: A titled row of cards that scrolls sideways, rests card by card and lets the next card peek past the edge.
---

A row of cards under a heading, like the rows of a music or video app. It scrolls sideways with a swipe, a trackpad, the scrollbar or Tab, rests on a card each time, and always lets the next card peek past the edge so you can tell there is more.

::demo{pattern="shelf" align="start" height="360"}
::

## Built from

- [`<scroll-area axis="x">`](/elements/scroll-area): the native scroller, the edge fades that appear only where there is more to see, and a peek-sized `scroll-padding-inline`.
- CSS scroll snap: `scroll-snap-type: x mandatory` on the row and `scroll-snap-align: start` on each card.
- Container query units: each card is a fraction of the row's visible width (`100cqi`), so the next card peeks by exactly the inset at any width. More columns appear as the row widens.

## The code

The HTML and CSS are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add shelf
```

Change the inset, and with it the peek and the fade, on the section:

```css
.shelf { --shelf-inset: 2rem; }
```

## Variants

- **Wide cards.** Set `--shelf-columns` lower in the container queries, for video thumbnails or featured items.
- **Paging buttons and positions.** When people need "previous" and "next" buttons or slide markers, use [`<scroll-carousel>`](/elements/scroll-carousel) instead.
- **Inside a card.** Give the shelf a surface on a wrapper, never on the scroll area: its edge fades would mask the wrapper's shadow.

## Accessibility

- The row is a real list (`<ul role="list">`), so screen readers announce how many cards it holds, and the scroll area is named by the shelf's heading. Name either the scroll area or its wrapper, not both: each named region is a landmark, and two with the same name would list every shelf twice. Here the `<section>` has no name, so it adds no landmark.
- Card text stays selectable and a long press keeps the link menu, as for any link.
- Every card is a link. Tab moves from card to card and the browser scrolls each into view; the skin's scroll padding keeps it clear of the faded edge.
- "See all" repeats what it's for in hidden text ("See all recently played"), so it makes sense in a list of links.
- Nothing depends on swiping: the scrollbar, a trackpad, the keyboard and Tab all work.

## Motion

- The browser's own scrolling and snap physics; nothing is animated by script.
- The edge fades follow the scroll position where scroll-driven animations exist, and crossfade in 150 ms elsewhere.
- Cards take the design system's press feedback: `scale(0.97)` over 160 ms on `--ease-out`.

## Platform

::tiers{pattern="shelf"}
::

## Learned from

The peeking edge and the column counts follow the shelves of Apple's Music and TV apps and the scroll-snap guidance on web.dev.
