---
title: Context menu
summary: Hold something and its menu opens right there. Without letting go, slide to an item and let go on it.
for: Everything you can do with one thing
is: hold-menu="actions"
also: right click, long press
platform: contextmenu event, popover with a source, anchor positioning
touch: Hold, slide to an item and let go
cursor: Right click, or hold, slide and let go
keyboard: Shift F10, then arrows
---

```html demo
<div class="card row" hold-menu="photo-menu" tabindex="0" style="max-inline-size: 24rem">
  <span class="grow">Harbor at dusk.jpg</span>
  <button class="icon plain" commandfor="photo-menu" command="toggle-popover" aria-label="Actions for Harbor at dusk">
    ⋯
  </button>
</div>
<div id="photo-menu" popover>
  <div focusgroup="menu nomemory">
    <button>Open</button>
    <button>Copy link</button>
    <button class="danger">Delete</button>
  </div>
</div>
```

| Attribute          | On          | What it does                                        |
| ------------------ | ----------- | --------------------------------------------------- |
| `hold-menu="id"`   | any element | Opens the [menu](/press/menu) with that id at the pointer |

The menu itself is an ordinary [menu](/press/menu). Let go without sliding and it stays open. A finger that moves before the menu opens scrolls the page, a mouse selects text. A press on a field, a handle or a button with its own `commandfor` belongs to them.

Keep a visible button for the same menu, as here: not everyone knows about holding.
