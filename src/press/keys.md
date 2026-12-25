---
title: Hotkeys
summary: aria-keyshortcuts tells a screen reader about a shortcut. Here it also works.
for: Give a button a key of its own
is: aria-keyshortcuts="n"
also: shortcuts, keyboard
platform: aria-keyshortcuts
keyboard: The keys you name
---

```html demo
<div class="row">
  <input type="search" aria-keyshortcuts="/" aria-label="Search"
    placeholder="Press / to search" style="inline-size: 14rem">
  <button aria-keyshortcuts="Meta+J" command="--copy" commandfor="hotkey-note">
    Copy note <kbd>⌘J</kbd><span part="done">Copied</span>
  </button>
  <span id="hotkey-note" class="muted">Boat at 9:22</span>
</div>
```

A field gets the focus, anything else is pressed. `Meta` is ⌘ on a Mac and Ctrl elsewhere. Several shortcuts are separated by a space.

A single key does nothing while the user types, and what is hidden, disabled or behind a dialog is skipped.
