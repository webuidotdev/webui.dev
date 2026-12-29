---
title: Hint
summary: A few words on hover, on focus or on a long press.
for: Explain a button in a few words
is: interestfor="tip"
also: tooltip
platform: interestfor, popover="hint", anchor positioning
touch: Hold a finger on it
cursor: Rest on it
keyboard: Focus it, Escape hides
---

```html demo
<div class="row">
  <button class="icon" interestfor="bold-hint" aria-label="Bold" aria-keyshortcuts="Meta+B"><b>B</b></button>
  <span id="bold-hint" popover="hint">Bold <kbd></kbd></span>
  <button class="icon" interestfor="italic-hint" aria-label="Italic" aria-keyshortcuts="Meta+I"><i>I</i></button>
  <span id="italic-hint" popover="hint">Italic <kbd></kbd></span>
</div>
```

| Attribute          | On                 | What it does                             |
| ------------------ | ------------------ | ---------------------------------------- |
| `interestfor="id"` | a button or a link | Shows the hint with that id              |
| `popover="hint"`   | the hint           | Closes other hints, but not an open menu |

The script links the two for screen readers: the hint names a button that has no name, and describes one that has. `--interest-delay-start` and `--interest-delay-end` are the pauses. An empty `<kbd>` shows the [shortcut](/press/keys) of the button.

From one button to the next it is one hint that moves over.

Put only what can be missed into a hint. What people need belongs on the page.
