---
title: Grammar
summary: Nine kinds of words. When you know them, you can guess the markup of a part you have never opened.
for: Guess the name of anything
---

```html demo
<ul class="list" style="inline-size: min(26rem, 100%)">
  <li>
    <swipe-actions id="order" full-swipe>
      <span class="avatar success">LP</span>
      <span class="grow">Leo Park, two seats</span>
      <button class="icon plain" command="--reveal" commandfor="order" aria-label="Actions for Leo Park">⋯</button>
      <button slot="trailing" class="danger" toolname="cancel_order">Cancel</button>
    </swipe-actions>
  </li>
</ul>
```

| Word | Says | For example |
| --- | --- | --- |
| Tag | What it is | `<button>`, `<dialog>`, `<swipe-sheet>` |
| Class | How it looks | `class="solid danger sm"` |
| Custom property | How much | `--hue: 155`, `--sheet-detents: 45% 100%` |
| Attribute | How it behaves | `popover`, `drag-sort`, `full-swipe` |
| Command | What a button does, and to whom | `command="show-modal" commandfor="pay"` |
| `part`, `slot` | Which piece it is | `part="handle"`, `slot="trailing"` |
| `:state()`, `:open`, `aria-*` | How it is now | `swipe-actions:state(open)` |
| Event | What happened | `reorder`, `detentchange`, `tabchange` |
| `toolname` | What an agent may do | `toolname="cancel_order"` |

Two rules keep them apart. A class never changes behavior, so you can restyle anything safely. An attribute never changes the look, so you can use a behavior in your own design.

`data-*` attributes are yours. The library doesn't read or write them.

## When there is no tag of ours

There are five elements of our own: `swipe-sheet`, `swipe-actions`, `swipe-tabs`, `swipe-toast` and `pinch-zoom`. Everything else is an attribute or a class on the browser's own element, because the browser's own element already has the role, the keyboard and the form support.

## Where the names come from

A name is a move and what it moves: `swipe-sheet`, `drag-sort`, `hold-select`. It is also the address, with a slash for the dash: `webui.dev/drag/sort`.

A name is there only when the markup doesn't say it already. A [menu](/hold/menu) opens when you hold its row, because the row has the button that opens it.
