---
title: Hotkeys
summary: aria-keyshortcuts tells a screen reader about a shortcut. Here it also works, and an empty <kbd> shows it.
for: Give a button a key of its own
is: aria-keyshortcuts="Meta+K"
also: shortcuts, hotkeys, keyboard, kbd
platform: aria-keyshortcuts, kbd
keyboard: The keys you name
---

```html demo
<div class="stack" style="inline-size: min(20rem, 100%)">
  <label class="field">
    <span class="row">Port <kbd class="end"></kbd></span>
    <input type="search" aria-keyshortcuts="/">
  </label>
  <div class="row">
    <button aria-keyshortcuts="Meta+J" command="--copy" commandfor="boat">
      Copy <kbd></kbd><span part="done">Copied</span>
    </button>
    <span id="boat" class="muted">Boat at 9:22</span>
  </div>
  <div class="row" style="align-items: end">
    <label class="field grow">Seats<input id="seats" type="number" value="2" min="1" max="9"></label>
    <button commandfor="seats-menu" command="toggle-popover">Change</button>
  </div>
</div>
<div id="seats-menu" popover>
  <div focusgroup="menu" aria-label="Seats">
    <button aria-keyshortcuts="Alt+ArrowUp" command="--step-up" commandfor="seats">One more <kbd></kbd></button>
    <button aria-keyshortcuts="Alt+ArrowDown" command="--step-down" commandfor="seats">One less <kbd></kbd></button>
  </div>
</div>
```

A field gets the focus, anything else is pressed. The keys of a closed menu work too.

| Write | Pressed with |
| --- | --- |
| `Meta+K` | ⌘K on a Mac, Ctrl+K elsewhere |
| `n`, `/`, `?`, `F2` | One key |
| `Alt+ArrowUp`, `Control+Plus`, `Shift+Space` | `Control`, `Alt`, `Shift` and `Meta`, then the name of the [key](https://developer.mozilla.org/docs/Web/API/UI_Events/Keyboard_event_key_values) |
| `Meta+K /` | Either of the two, the first one is shown |

## Which button

- **Nothing breaks typing.** In a field a letter is a letter, and undo, copy and paste belong to the text.
- **The row with the focus wins.** With `aria-keyshortcuts="e"` on Archive in every row, E archives the row you are in. When it could be any row, the first E goes to the first one and does nothing else.
- **What can't be pressed is skipped:** hidden, disabled, or behind a dialog. The menu of a row has to be open.
- **Escape** closes what is open first.
- **Any keyboard.** K is the same key when it types л, ل or ˚.

## Turn off single keys

A voice that types can press `n` by accident, so a page with single keys needs a switch for them ([WCAG 2.1.4](https://www.w3.org/WAI/WCAG22/Understanding/character-key-shortcuts)). `--single-keys: 0` turns them off, here with an ordinary checkbox:

```html
<label><input type="checkbox" role="switch" id="single-keys" checked> Shortcuts with one key</label>
```

```css
:root:has(#single-keys:not(:checked)) { --single-keys: 0 }
```

## In a script

Changing the attribute changes the key and the label. `hotkey()` writes a label anywhere else:

```js
import { hotkey } from 'webui.dev/press/keys'

hotkey('Meta+Shift+K') // ⇧⌘K on a Mac, Ctrl+Shift+K elsewhere
```

Not every combination is free: browsers keep some for themselves, such as ⌘T, ⌘W and ⌘N.
