---
title: Sortable
description: A ranked list people reorder by dragging, with the keyboard or with the arrows on each row, and save with its form.
---

A short list where order is the point: priorities, a playlist, the steps of a checklist. People drag a row by its grip, carry it with the keyboard, or nudge it with the arrows, and the ranks renumber as the row moves: the slot where it will land shows its new rank.

::demo{pattern="sortable" height="560"}
::

## Built from

- [`<sortable-list>`](/elements/sortable-list): drags the rows with a pointer, touch or the keyboard, announces every step, and submits the order as `priority` entries with the form. Reset puts the first order back.
- Invoker commands: each arrow is a plain `<button>` with `command="--move"` and `data-to="up"` or `"down"`. The element keeps the arrows at the ends `aria-disabled`.
- The skin's grip: an empty `<button data-part="handle">` gets the six-dot grip and the name "Move" plus the row's title.
- A CSS counter for the ranks, and `:nth-child(-n + 3 of …)` for the highlighted top three.

## The code

The HTML and CSS are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add sortable
```

Save as soon as the order changes, instead of on submit:

```js
document.getElementById('sortable-roadmap').addEventListener('reorder', (event) => {
  fetch('/api/priorities', { method: 'PUT', body: JSON.stringify(event.detail.order) })
})
```

## Variants

- **Without the form.** Drop the `<form>`, the `name` and the footer, and save from `reorder`.
- **Long lists.** The list scrolls the page while you drag near an edge. For a list inside a scrolling panel, the panel scrolls instead.
- **Framework-rendered rows.** Add `mode="event"`: the element reports `event.detail.order` and leaves the DOM to your framework.
- **No arrows.** Keep them. They are the only way to reorder for people who can't drag (WCAG 2.5.7), and they cost one line each.

## Accessibility

- Each grip is a button named "Move Faster search" (from the row's `data-label`), described by the keyboard instructions: Space or Enter picks the row up, the arrow keys move it, Space or Enter drops it and Escape puts it back. The grip keeps focus while the row travels.
- Every step is announced politely: "Picked up Offline mode. Position 2 of 5.", "Offline mode moved to position 1 of 5." The arrow buttons announce their moves the same way.
- The arrows are named for their row ("Move Faster search up") and stay focusable when they can't move further; focus stays on an arrow as its row moves.
- The list is an ordered list named by the heading and described by the hint (`aria-labelledby` and `aria-describedby` on the `<ol>`), so screen readers count the rows. The ranks are CSS, so they aren't read twice.

## Motion

- The lifted row takes a raised material and a deeper shadow, and grows 2% over 160 ms `--ease-out`. The rows around it make room over 250 ms, and it lands over the same 250 ms.
- With the keyboard, the carried row jumps from place to place; arrows pressed with the keyboard move their row at once. Under reduced motion nothing slides.

## Platform

::tiers{pattern="sortable"}
::

Everything works in current browsers. For the arrows in Safari before 26.2 and Firefox before 144, load `webui.dev/polyfills`.

## Learned from

The move buttons follow the rearrangeable listbox example of the WAI-ARIA Authoring Practices. The announcements and keyboard model come from the drag and drop library behind the element, and the live ranks from task managers that renumber as you drag.
