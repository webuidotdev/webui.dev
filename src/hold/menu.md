---
title: Context menu
summary: Hold a finger on something and its menu opens right there. The same finger slides to an item and lets go on it.
also: right click, long press
platform: contextmenu event, popover with a source, anchor positioning
touch: Hold, slide to an item and let go
cursor: Right click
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

The menu itself is an ordinary [menu](/press/menu). A finger that lets go without sliding leaves it open. A finger that moves before the menu opens scrolls the page.

Keep a visible button for the same menu, as here: not everyone knows about holding.
