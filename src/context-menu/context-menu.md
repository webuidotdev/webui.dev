---
group: Press
title: Context menu
summary: The same menu on a right click, a long press or Shift+F10. One attribute says whose it is.
platform: contextmenu event, popover with a source, anchor positioning
---

```html demo
<div class="card row" contextmenu="photo-menu" tabindex="0" style="max-inline-size: 24rem">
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
| `contextmenu="id"` | any element | Opens the [menu](#menu) with that id at the pointer |

Keep a visible button for the same menu, as here: not everyone knows about the right click.
