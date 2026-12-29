---
title: Grammar
summary: Nine kinds of words. When you know them, you can guess the markup of a part you have never opened.
for: Guess the name of anything
---

```html demo
<ul class="card" style="inline-size: min(26rem, 100%)">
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
| Tag | What it is | `<button>`, `<dialog>`, `<swipe-actions>` |
| Class | How it looks | `class="solid danger sm"`, `class="drawer"` |
| Custom property | How much | `--hue: 155`, `--drawer-stop: 11rem 24rem` |
| Attribute | How it behaves | `popover`, `sortable`, `full-swipe` |
| Command | What a button does, and to whom | `command="show-modal" commandfor="pay"` |
| `part`, `slot` | Which piece it is | `part="handle"`, `slot="trailing"` |
| `:state()`, `:open`, `aria-*` | How it is now | `swipe-actions:state(open)` |
| Event | What happened | `reorder`, `zoomchange`, `actionend` |
| `toolname` | What an agent may do | `toolname="cancel_order"` |

An attribute never changes the look, so you can use a behavior in your own design.

Each page says of its word what it means by default, what else it can be, what is yours to set, and what it doesn't go with.

Our words on native tags can be written as [valid HTML](/docs/use) too: `data-sortable` is `sortable`. All other `data-*` attributes are yours. The library doesn't read or write them.

## When there is no tag of ours

There are three elements of our own: `swipe-actions`, `toast-region` and `zoom-view`. Everything else is an attribute or a class on the browser's own element, because the browser's own element already has the role, the keyboard and the form support.

## Where the names come from

A name says what the thing can do or what it is: `sortable`, `selectable`, `drawer`. The address says how a hand does it: `webui.dev/drag/sort`, `webui.dev/hold/select`, `webui.dev/swipe/drawer`.

A name is there only when the markup doesn't say it already. A [menu](/hold/menu) opens when you hold its row, because the row has the button that opens it.
