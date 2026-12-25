---
title: Sortable
summary: Drag a row by its handle, or move it with the arrow keys. One attribute on a list.
also: reorder, drag and drop
platform: moveBefore(), pointer capture, Web Animations
touch: Drag the handle
cursor: Drag the handle
keyboard: Arrows on the handle, Escape puts it back
---

```html demo
<ol class="list" drag-sort style="max-inline-size: 24rem">
  <li><button class="icon plain" part="handle" aria-label="Move Uno">⠿</button> Uno</li>
  <li><button class="icon plain" part="handle" aria-label="Move Naoshima">⠿</button> Naoshima</li>
  <li><button class="icon plain" part="handle" aria-label="Move Teshima">⠿</button> Teshima</li>
  <li><button class="icon plain" part="handle" aria-label="Move Inujima">⠿</button> Inujima</li>
</ol>
```

|                 |                                                             |
| --------------- | ----------------------------------------------------------- |
| `drag-sort`      | On any element with items as children, in a column or a row |
| `part="handle"` | What starts the drag, a button inside each item             |
| `reorder`       | Event on the list, `detail` has `item`, `from` and `to`     |

Escape puts the item back. The item itself moves in the page, not a copy, so a video inside goes on playing and a field keeps its text.
