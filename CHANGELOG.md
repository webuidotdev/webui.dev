# Changelog

Until 1.0 a name can change only when the middle number does, from 0.1 to 0.2, and the line here says what to write instead. The alphas of 0.1.0 come before that promise: there a name can change in any of them.

## 0.1.0-alpha.1, not published yet

### Write instead

| Before | Now |
| --- | --- |
| `hold-menu="id"` on a row | Nothing. A `<li>` or a `<tr>` with a menu button opens that menu from anywhere in it |
| `hold-menu="id"` on anything else | Make it a row of a list, or keep only its button |
| `tones.sent = […]` | `--sound-sent: url(/sounds/sent.mp3)` in CSS. `play('sent', button)` stays |
| `<div popover><div focusgroup="menu nomemory">` | `<div popover focusgroup="menu">`. The longer way still works |
| `<dialog><swipe-sheet>` | `<dialog class="drawer">` |
| `<swipe-sheet popover>` | `<div popover class="drawer">` |
| `--sheet-side: start` | `class="drawer start"`, or `end`. Without a word it comes from below on a phone and is a dialog in the middle of a wide screen. The top is gone |
| `--sheet-detents: 45% 100%` | `--drawer-stop: 11rem`, the heights to stop at on the way up. It always goes on to its full height |
| `detentchange`, `swipe-sheet:state(expanded)` | Nothing. `--drawer-progress` tells your CSS how far it is out |
| `<swipe-tabs>` | `<div class="reel tabs">`. The `aria-label` of a panel is the name of its tab, and there are no tab buttons to write |
| `selected` and `tabchange` of tabs | `scrollIntoView()` on a panel, and the browser's own `scrollsnapchange` on the reel |
| `drag-sort`, `hold-select`, `hold-confirm` | `sortable`, `selectable`, `confirm` |
| `<pinch-zoom>`, `<swipe-toast popover="manual">` | `<zoom-view>`, `<toast-region>`. The region is a popover by itself |
| `<ul class="list">` | `<ul class="card">` |

### New

- Every attribute of ours on a native tag has a second spelling that a validator accepts: `data-sortable` is `sortable`. If HTML takes one of our words one day, the short one is the browser's, and the console says so.
- Tabs, dots and arrows are a reel with one more word: `class="reel tabs"`, `reel dots`, `reel arrows`. Chrome and Edge draw them without a script, Safari and Firefox get real buttons.
- `confirm="twice"`: the first press asks, the second one within four seconds does it.
- A drawer stops at several heights, `--drawer-stop: 11rem 17rem`, and without a script it is a plain dialog.
- Each page says of its word what it means by default, what else it can be, what is yours to set, and what it doesn't go with. `import 'webui.dev/build/check'` says the last one in the console while you develop.
- Sound from recordings of real keys, for buttons, switches, sliders, menus and errors. Another take every time, silent until `--sound` says how loud.
- Hotkeys from `aria-keyshortcuts` in any alphabet, for the items of a closed menu too, with `--single-keys: 0` to turn off single letters. An empty `<kbd>` shows ⌘K on a Mac and Ctrl+K elsewhere.
- Accessibility as a list of promises with tests: keyboard, screen reader, text twice as large, less motion, more contrast, less transparency, forced colors, right to left.
- The first heading of a dialog names it, and `skip` is a link past the navigation.
- `role="alertdialog"` on a dialog: a screen reader says the first paragraph together with the name.
- A bar of menus with `focusgroup="menubar"`: left and right open the menu beside the open one.
- Home, End and Ctrl+A in a list with `selectable`.
- `autosubmit` on a field with a `maxlength`, such as a code from a message: the form goes when the last character is in.
- `<input type="checkbox" all="mail">` turns on all with the name `mail`, and shows a dash when only some are on.
- `command="--toggle-password"` shows a password, and hides it again before the browser offers to save it.
- `{"errors": {"email": "Taken"}}` from the server goes to the field with that name in a form with `async`.
- `<p part="empty">` in the list of a combo box is what it says when nothing fits.
- `begins` and `holds` find words the way people read them, for a filter of your own.
- [Panes](https://webui.dev/drag/panes): `<hr tabindex="0">` between two parts of `.panes` is a border you can move.
- [Two knobs](https://webui.dev/input/range) on one line: `<fieldset class="range">` around two ranges.
- [Tree](https://webui.dev/press/tree): `<ul role="tree">`, where a button opens the list after it.
- [Grid](https://webui.dev/press/grid): arrows between the cells of `<table role="grid">`, and rows that open in `role="treegrid"`.
- [Feed](https://webui.dev/swipe/feed): posts that keep coming in `<section role="feed">`, with `--more` on a button.
- With them every pattern of the W3C guide has a part here.

### Better

- The combo box finds São Paulo by `sao`, and Enter that finishes a Japanese or a Chinese word no longer picks an option.
- `class="code"` takes `123 456`, `123-456` and `Your code is 123456`. It cut off the last digit.
- Letters in a menu find whole words, `new w` for New window. The space pressed an item before.
- Tab closes a menu and goes on from its button. The menu stayed open.
- A toast waits while the person is in another tab or window. F6 goes to its button and back, and after Undo the focus is where it was.
- From one button to the next it is one hint that moves over, not two that blink.
- In Firefox the page behind a modal dialog no longer scrolls.
- In Firefox `autosave` no longer keeps card numbers and one-time codes. In every browser the same goes for `autocomplete="billing cc-number"`.
- In Safari a link right under a reel or under tabs can be pressed. The room for shadows lay over it.
- A button in a form with `undo` is busy only while the form is sent, not while you can still take it back.
- The name of a combo box stays the same while its list is open. An option used to become a part of it.
- A tab says which panel it opens, and in Firefox Tab goes from it straight to the panel.
- Rows with swipe actions, tabs and buttons with a key are at their place before the script arrives, so nothing jumps when it does.
- A list of 1000 rows with swipe actions is ready three times sooner.
- A row with swipe actions that you catch while it comes to rest follows your hand. It could jump back.
- A button with `confirm` in a row keeps its hold. The menu of the row opened over it.
- A drawer pulled up past its end no longer shows the page under its lower edge. A mouse and a trackpad pull it a little further and it springs back, a finger stops at the end.
- A mouse that holds still before it lets go no longer throws what it dragged.
- Several toasts lie in a stack with the newest in front, and part when you point at them or tab to one. They covered the page before.
- A toast flies away in one piece. On a wide screen its edge was cut in a straight line.
- A menu keeps its look while it fades out. Its items jumped to the middle.
- `actionend` reaches the document after `optimistic="remove"` too. The row went first and took the event with it.
- A group of radios with nothing chosen looks like it. Every one of them looked chosen.
- In Safari a mouse that leaves what it drags no longer sends it back.
- In Safari the page behind a drawer gets darker as the drawer comes in. It stayed bright.
- In Safari the page behind an open dialog or drawer no longer scrolls.
- On a touch screen a toast that a finger has touched goes away by itself. It waited for a tap elsewhere.
- On an iPhone the menu of a row stays open after a finger that held still. It closed as the finger let go.
- In Safari a long press on a button, a handle or the title of a `<details>` no longer selects its words.
- A list of suggestions inside a `<label>` stays closed after a press on one of them. It opened again.
- The polyfill for `focusgroup` no longer downloads the library a second time in a page that loads it with `<script src="https://webui.dev">`.

## 0.1.0-alpha.0, never published

The first version of the library as one package.

- Sheet, swipe actions, tabs, toast, reel, sortable list, menus, hold to confirm, hold to select, pinch zoom, combo box, forms with undo and drafts, theme, layouts, and everything else on [webui.dev](https://webui.dev).
- Six moves, `point`, `press`, `hold`, `swipe`, `drag` and `pinch`, each by touch, cursor, pen and keyboard, and each with a button that does the same.
- One address for the page, the import, the file and the element: `webui.dev/swipe/sheet`.
- Polyfills for `command`, `closedby`, `focusgroup` and `interestfor`. They load only where the browser needs them.
- Nothing in common with `webui.dev@0.0.1` from 2025, which was an experiment with Vue.
