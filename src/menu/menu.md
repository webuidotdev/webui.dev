---
group: Press
title: Menu
summary: A popover with commands. Arrows, first letters, Home, End and Escape work.
platform: popover, focusgroup, anchor positioning, commands
---

```html demo
<button commandfor="file-menu" command="toggle-popover">File</button>
<div id="file-menu" popover>
  <div focusgroup="menu nomemory">
    <button>Rename <kbd>F2</kbd></button>
    <button>Duplicate</button>
    <button>Move to…</button>
    <hr>
    <button class="danger">Delete</button>
  </div>
</div>
```

The browser opens it, places it by the button, flips it at the screen edge and closes it on a press outside. The script adds what is missing: a menu opened from the keyboard takes the focus, letters jump to an item, and choosing one closes the menu.

| Attribute                               | On                  | What it does                   |
| --------------------------------------- | ------------------- | ------------------------------ |
| `commandfor` `command="toggle-popover"` | the button          | Opens the popover with that id |
| `popover`                               | the panel           | A layer above the page         |
| `focusgroup="menu nomemory"`            | the group inside it | Menu roles and arrow keys      |

Items are buttons for actions and links for places. `role="menuitemcheckbox"` keeps the menu open.
