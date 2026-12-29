---
title: Menu
summary: A popover with commands. Arrows, first letters, Home, End and Escape work.
for: Choose one of several actions
is: focusgroup="menu"
also: dropdown
platform: popover, focusgroup, anchor positioning, commands
touch: Tap, or press, slide to an item and let go
cursor: Click, or press, drag and let go
keyboard: Arrows, first letters, Home, End, Escape
---

```html demo
<div class="card row" style="max-inline-size: 22rem">
  <span class="grow"><strong>Trip plan</strong><br><small class="muted">Edited today</small></span>
  <button commandfor="file-menu" command="toggle-popover">File</button>
</div>
<div id="file-menu" popover focusgroup="menu">
  <button aria-keyshortcuts="F2">Rename <kbd></kbd></button>
  <button>Duplicate</button>
  <button>Move to…</button>
  <hr>
  <button class="danger">Delete</button>
</div>
```

Press the button, slide to an item and let go, all in one move. Or press once, look, and press again. Every menu does both, with a mouse and with a finger, and there is nothing to turn on.

The browser opens the menu, places it by the button, flips it at the screen edge and closes it on a press outside. The script adds what is missing: the slide, the focus for a menu opened from the keyboard, letters that find an item, and closing after a choice. Type `new w` to get to New window past New folder, or the same letter again for the next item with it.

| Attribute                               | On         | What it does                   |
| --------------------------------------- | ---------- | ------------------------------ |
| `commandfor` `command="toggle-popover"` | the button | Opens the popover with that id |
| `popover`                               | the menu   | A layer above the page         |
| `focusgroup="menu"`                     | the menu   | Menu roles and arrow keys      |

Items are buttons for actions and links for places. `role="menuitemcheckbox"` keeps the menu open. A [key of its own](/press/keys) works while the menu is closed, too.

## A bar of menus

`focusgroup="menubar"` around the buttons makes them one stop for Tab. Left and right move along the bar, and from an open menu they open the one beside it.

```html demo
<div class="row card" focusgroup="menubar" aria-label="Trip plan">
  <button class="plain" commandfor="plan-file" command="toggle-popover">File</button>
  <button class="plain" commandfor="plan-edit" command="toggle-popover">Edit</button>
</div>
<div id="plan-file" popover focusgroup="menu">
  <button>New trip</button>
  <button>Print</button>
</div>
<div id="plan-edit" popover focusgroup="menu">
  <button>Undo</button>
  <button>Copy as text</button>
</div>
```

## In a row and on a phone

In a row of a list or a table the same menu opens [from anywhere in the row](/hold/menu). On a phone it can be a [sheet](/swipe/sheet), with a heading and the menu inside: `<swipe-sheet popover><h2>…</h2><div focusgroup="menu">`.
