---
title: Sortable
summary: Drag a row by its handle, or move it with the arrow keys. One attribute on a list.
for: Put rows in your own order
is: sortable
also: reorder, drag and drop
platform: moveBefore(), pointer capture, Web Animations
touch: Drag the handle
cursor: Drag the handle, or click a button
keyboard: Arrows on the handle, Escape puts it back
default: Its children, in a column or a row
yours: `part="handle"`, what starts the drag
---

```html demo
<ol class="card" sortable style="max-inline-size: 24rem">
  <li><button class="icon plain" part="handle" aria-label="Move Uno">⠿</button> Uno</li>
  <li><button class="icon plain" part="handle" aria-label="Move Naoshima">⠿</button> Naoshima</li>
  <li><button class="icon plain" part="handle" aria-label="Move Teshima">⠿</button> Teshima</li>
  <li><button class="icon plain" part="handle" aria-label="Move Inujima">⠿</button> Inujima</li>
</ol>
```

|                 |                                                             |
| --------------- | ----------------------------------------------------------- |
| `sortable`      | On any element with items as children, in a column or a row |
| `part="handle"` | What starts the drag, a button inside each item             |
| `--move-up`, `--move-down` | Commands for an item, for people who can't drag  |
| `reorder`       | Event on the list, `detail` has `item`, `from` and `to`     |

Not everyone can drag or has a keyboard, so give the same move to a button. A row's menu is a good place for it:

```html
<li id="uno">
  Uno
  <button command="--move-up" commandfor="uno">Move up</button>
  <button command="--move-down" commandfor="uno">Move down</button>
</li>
```

Escape puts the item back. The item itself moves in the page, not a copy, so a video inside goes on playing and a field keeps its text.
