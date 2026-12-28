---
title: Context menu
summary: Hold a row and the menu of its button opens right there. Without letting go, slide to an item and let go on it.
for: Everything you can do with one thing
also: right click, long press
platform: contextmenu event, commands, popover, anchor positioning
touch: Hold, slide to an item and let go
cursor: Right click, or hold, slide and let go
keyboard: Shift F10, then arrows
---

```html demo
<ul class="list" style="inline-size: min(24rem, 100%)">
  <li>
    <span class="grow">Harbor at dusk.jpg</span>
    <button class="icon plain" commandfor="photo" command="toggle-popover" aria-label="Actions for Harbor at dusk">⋯</button>
  </li>
  <li>
    <span class="grow">Ferry, upper deck.jpg</span>
    <button class="icon plain" commandfor="photo" command="toggle-popover" aria-label="Actions for Ferry, upper deck">⋯</button>
  </li>
</ul>
<div id="photo" popover focusgroup="menu">
  <button>Open</button>
  <button>Copy link</button>
  <button class="danger">Delete</button>
</div>
```

There is nothing to add. A `<li>` or a `<tr>` with a [menu](/press/menu) button in it opens that menu from anywhere in the row, at the finger or the cursor. Let go without sliding and it stays open.

It is a press of the button, so one menu can serve the whole list. The menu's `toggle` says which row it came from:

```js
photo.addEventListener('toggle', ({ source }) => {
  row = source?.closest('li') ?? row
})
```

| Press on | Whose it is |
| --- | --- |
| A field, a handle, a button with its own `commandfor` or `hold-confirm` | Theirs |
| A link, with the right button | The browser's: only there can you open it in a new tab |
| A row with two menus | Nobody knows which one you mean, so only the buttons open them |
| Anything outside a list or a table | The browser's, so the text of an article can be selected |

A finger that moves before the menu opens scrolls the page, a mouse selects text. A finger can't select the text of such a row, so give the menu a "Copy" if people will want it.
