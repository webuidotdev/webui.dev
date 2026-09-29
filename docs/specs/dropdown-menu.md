# `<dropdown-menu>` — menu button menus with submenus

Wave 2 · pattern A. Plan §6.4.

## Anatomy
```html
<button commandfor="file-menu" command="toggle-popover">File</button>
<dropdown-menu id="file-menu" popover>
  <button role="menuitem">New file <kbd>⌘N</kbd></button>
  <button role="menuitemcheckbox" aria-checked="true">Show hidden</button>
  <hr>
  <button role="menuitem" commandfor="share-menu" command="toggle-popover">Share…</button>
</dropdown-menu>
<dropdown-menu id="share-menu" popover>…</dropdown-menu>
```
- The host is `popover="auto"` + `role=menu` (ElementInternals). The first element children are items: `button` or `[role=menuitem|menuitemcheckbox|menuitemradio]`, plus `hr` separators (role=separator) and `[role=group]` with a label.
- Anchoring and placement work as in `pop-over`. The default placement is `block-end span-inline-end`, and submenus use `inline-end span-block-end`.

## Behavior (APG menu button + menu)
- **Opening.** From the invoker: Enter/Space/↓ opens with focus on the first item, ↑ on the last. The element listens to invoker keydown via the `beforetoggle` source.
- **Inside:**
  - ↑/↓ with wrap, Home/End, typeahead;
  - Enter/Space activates;
  - → opens the submenu; ← closes it and returns to the parent item;
  - Esc closes the current level and returns focus.
- **Submenus:** nested `dropdown-menu`s opened by an item's `commandfor`. A submenu opened from inside its parent keeps the parent open (native popover nesting). Hover intent opens after 100 ms with a **safe triangle** that tolerates diagonal pointer movement towards the submenu.
- **Selection:**
  - activating a `menuitem` fires `select` (cancelable, `detail: { item, value }`), then closes all levels unless `data-keep-open`;
  - checkbox items toggle `aria-checked`; radio items within a group are exclusive;
  - disabled items use `aria-disabled` and stay focusable.
- **Focus** returns to the invoker on close.
- **Morph:** the optional `morph` attribute works as in `pop-over`.
- **High frequency:** no animation when opened via the keyboard (`:state(instant)` when the opening event came from keyboard).

## API
- **Attributes:** `placement`, `offset`, `morph`.
- **Events:** `select`.
- **States:** `open`, `starting`, `ending`, `instant`, `submenu`, `side-*`.
- **CSS vars:** `--transform-origin`.

## Platform
- Features: `popover` 🆕, `invoker-commands` 🆕, `anchor-positioning` 🆕.
- Guides: resilient-context-menus-and-nested-dropdowns, custom-button-actions.

## Tests
- The APG keyboard map, fully.
- Typeahead.
- The submenu via keyboard and hover (with the safe triangle).
- Checkbox and radio items.
- `select` event cancel.
- Focus return.
- No animation on keyboard open.
- axe passes.

## Docs demos
File menu with shortcuts, checkable items, radio groups, submenus, split button, FAB menu (a speed-dial list), morphing menu.

## Patterns
`dropdown-menu`, `split-button`, `fab-menu`.
