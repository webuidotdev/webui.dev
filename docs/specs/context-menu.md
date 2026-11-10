# `<context-menu>` — right-click and long-press menus with preview

Wave 2 · pattern A. Plan §6.4. It shares the menu controller with `dropdown-menu`: extract the shared behavior into `packages/core/src/controllers/menu.ts` if it doesn't exist yet, coordinating through the file's existence.

## Anatomy
```html
<ul id="files">…</ul>
<context-menu for="files" popover>
  <div data-part="preview"></div>          <!-- optional: filled with a clone of the target on long-press (iOS style) -->
  <button role="menuitem">Rename</button>
  <button role="menuitem">Delete</button>
</context-menu>
```

## Behavior
- **Triggers.** `for` holds the region's id. It opens on:
  - `contextmenu` in the region (right-click; `preventDefault`);
  - Shift+F10 or the Menu key when focus is inside the region;
  - long-press on touch (`useLongPress`; suppress the iOS callout and text selection on the region during the press).
- **The native menu stays reachable.** Shift with a right-click opens the browser's menu (Firefox already reserves that), and so does any trigger on a text field inside the region (input, textarea, select, a contenteditable child), whose native menu holds paste, spelling and autofill. A region that is itself editable keeps the context menu.
- **Anchoring.**
  - Pointer opening: move a zero-size virtual anchor (a shadow node with `anchor-name`) to the pointer coordinates, then `showPopover()`, so flip fallbacks still work.
  - Keyboard opening: anchor to the focused element.
- **Target.** The item under the pointer (`closest('[data-context-item], li, tr, [role=row], [role=option]')`) is exposed as `event.detail.target` in `select`, and as the `target` property while open.
- **Preview** (touch long-press, optional `[data-part=preview]`):
  - the element clones the target's visual (`cloneNode(true)` minus ids) into the preview slot;
  - scales it up with a lift animation;
  - dims the page (skin);
  - morphs back on close. Reduced motion means a crossfade.
- The menu behavior is identical to `dropdown-menu` (keyboard, typeahead, submenus, `select`).

## API
- **Attributes:** `for`.
- **Properties:** `target`.
- **Events:** `select` (`detail: { item, value, target }`).
- **States:** `open`, `preview`, `instant`, `side-*`.

## Tests
- Right-click opens at the pointer.
- Shift+F10 opens anchored to the focused item.
- A long-press (simulated pointer events with the touch pointerType) opens with a preview.
- `select` carries the target.
- Esc closes.
- axe passes.

## Docs demos
File list with a context menu, text editor-like menu, long-press preview on a photo grid (device frame: phone).

## Patterns
`context-menu-preview`.
