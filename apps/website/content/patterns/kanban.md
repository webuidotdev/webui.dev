---
title: Kanban
description: A board of columns whose cards move within and between columns by dragging, with the keyboard or with the arrows on each card.
---

A board for work in stages. Drag a card by its grip to reorder a column or carry it to the next one; with the keyboard, Left and Right cross columns; the arrows on each card move it up, down or to the neighboring column without dragging.

::demo{pattern="kanban" height="560" align="start"}
::

On a phone the columns become a row that snaps one column at a time, with the next one peeking in. The arrows get a row of their own at full touch size, and snapping pauses while you carry a card, so the board can scroll to any column.

::demo{pattern="kanban" device="phone" align="start"}
::

## Built from

- [`<sortable-list group="kanban">`](/elements/sortable-list), one per column: lists of one group exchange items, an empty column still takes cards, and the announcements name the column.
- `:state(over)` and `:state(empty)` from the element: the skin gives the column the card hovers an accent edge, and an empty column shows its message.
- Invoker commands: each card's arrows run `--move` with `data-to="up"` or `"down"` within the column, and `"previous-list"` or `"next-list"` across columns. Any column of the group takes the command, so a card's buttons keep working after it moves.
- The design system's badges for the tags, and scroll snapping for the columns on narrow screens, turned off with `:has(sortable-list:state(dragging))` while a card is carried.

## The code

The HTML and CSS are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add kanban
```

Save every move. `reorder` fires on each column whose order changed, with that column's card values in order:

```js
document.querySelector('.kanban').addEventListener('reorder', (event) => {
  save(event.target.id, event.detail.order)
})
```

Refuse a move, for example into a full column: the card flies back.

```js
document.querySelector('.kanban').addEventListener('beforereorder', (event) => {
  const { toList, fromList } = event.detail
  if (toList !== fromList && toList.querySelectorAll('li').length >= 3) event.preventDefault()
})
```

## Variants

- **More columns.** Add a `<div class="kanban-column">` with its heading and a `<sortable-list group="kanban">` around a `<ul>` named by that heading. The arrows find their neighbors in document order.
- **Framework-rendered cards.** Put `mode="event"` on every column and render each column from its `reorder` event's `order`.
- **Whole cards drag.** Remove the grips and hold the cards in `<div data-part="items">` columns. Cards then become buttons and can't hold other buttons, so the arrows move into a menu outside the card.
- **Tilt.** The lifted card leans 1.5 degrees. Remove the `rotate` rule for a flat lift.

## Accessibility

- Every column is a list named by its heading (`aria-labelledby` on the `<ul>`), so screen readers say "To do, list, 3 items". With a card's grip focused, Space picks it up, the arrow keys move it (Left and Right into the neighboring column), Space drops it and Escape puts it back in its own column. The grip keeps focus while the card travels.
- Every step names the column: "Picked up Export invoices as PDF. Position 2 of 3 in To do.", "Export invoices as PDF moved to position 1 of 2 in In progress."
- The arrows are the single-pointer alternative to dragging (WCAG 2.5.7): up and down reorder the column, and the side arrows change columns. They are named for their card and direction ("Move Export invoices as PDF down"), are always visible, stay focusable, and are `aria-disabled` where they would do nothing: up on the first card, the previous column in the first column. The column arrows point the other way in right-to-left pages.
- The assignee's initials are an image named "Assigned to Maya Chen", and the tag is text, so no card relies on color.

## Motion

- The lifted card takes a raised material and a deeper shadow, grows 2% and leans 1.5 degrees over 160 ms `--ease-out`; the cards around it make room over 250 ms, and it straightens as it lands over the same 250 ms.
- The column the card hovers takes an accent edge over 150 ms. A card carried with the keyboard jumps from place to place, and doesn't grow or lean. Under reduced motion nothing slides or leans.

## Platform

::tiers{pattern="kanban"}
::

Everything works in current browsers. For the arrows in Safari before 26.2 and Firefox before 144, load `webui.dev/polyfills`.

## Learned from

The board follows the kanban boards of issue trackers and the multiple-container examples of the drag and drop library behind the element. The per-card arrows come from the WAI-ARIA Authoring Practices guidance on alternatives to dragging.
