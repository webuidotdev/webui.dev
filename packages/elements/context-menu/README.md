# context-menu

A menu of actions for a region. It opens on a right-click at the pointer, on Shift+F10 or the Menu key next to the focused item, and on a touch long-press with a lifted preview of the pressed item. User docs live in `apps/website/content/elements/context-menu.md`; the behavior spec is `docs/specs/context-menu.md`.

- **APG pattern:** [Menu](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/) (without a menubar), opened as a context menu
- **Headless pattern:** A, the host is the popover (docs/plan.md §3.2)
- **Status:** experimental

## Anatomy

```html
<ul id="files">
  <li tabindex="0">report.pdf</li>          <!-- a target: the closest [data-context-item]; without any, li, tr, [role=row|option|gridcell|treeitem] -->
</ul>
<context-menu for="files" popover>          <!-- without `for`, the parent element is the region -->
  <div data-part="preview"></div>           <!-- optional: a long press shows a copy of the pressed item here -->
  <button type="button">Rename</button>
  <button type="button" role="menuitemcheckbox" aria-checked="false">Starred</button>
  <hr>
  <button type="button" commandfor="move" command="toggle-popover">Move to</button>
</context-menu>
<dropdown-menu id="move" popover>…</dropdown-menu>   <!-- a submenu -->
```

## Files

| File | What |
|---|---|
| `schema.ts` | The schema, and the `ContextMenu` class: registers the host in the shared menu model, adds `popover="auto"` when missing, starts the region triggers and preloads the behavior chunk at idle |
| `triggers.ts` | The region triggers, run from connect without the behavior: right-click, keys and long press; the open request; the callout rule |
| `ContextMenu.ce.vue` | Behavior: placement (pointer, anchored, preview), the preview, the menu (items, keyboard, activation, hover and safe area), press-drag-release, presence, focus return |
| `preview.ts` | The copy of the target for the preview |
| `mechanics.css` | UA popover chrome reset, the pointer and preview placements, the preview's fixed box, the ending state |

The menu model and one menu's behavior (`useMenu`), the modality listener, the document rules, the long press (`createLongPress`), the pointer capture that keeps the release of the opening press from light-dismissing the menu (`capturePress`) and `internalsOf()` (for `:state(pressing)` before the behavior loads) come from `@ui/core`, so a `<dropdown-menu>` opened from an item here is a submenu of this menu and no file of another element is imported. The entrance's first style is set synchronously by `usePresence`'s `prepare()` in `beforetoggle`, and a first open that mounts the behavior plays its entrance through `enter()`. The host `role` attribute comes from the schema's `roleAttribute`.

## Decisions

- **Triggers in the class.** A `contextmenu` event must be canceled while it dispatches, so the triggers can't wait for the lazy behavior. One set of document listeners serves every menu. Each event walks its composed path outwards, so the innermost region wins, and regions rendered late or replaced by a framework need no observer. The behavior mounts on the first open (`activate: 'open'`): a list with a menu per row costs nothing until one opens. Until it has mounted, an open menu stays invisible, so its default place never shows.
- **Requests.** A trigger stores an open request (mode, point, target, anchor, the pressing pointer), then calls `showPopover({ source })`. The source nests the menu under a popover that holds the region and gives an implicit anchor. The behavior reads the request in `beforetoggle`. A request while the menu is open (a second right-click) moves it in place.
- **At the pointer, no anchor element.** Anchor positioning can't anchor to a point. A shadow node would be a descendant of the host, which is not an acceptable anchor. So the menu's corner is placed with insets from `--pointer-x`/`--pointer-y`, and named `@position-try` rules flip it above and before the point. All three engines resolve the shadow-scoped `@position-try` names with `var()`s. Without `position-try`, the flips are measured and written instead. The side, the alignment and the transform origin (the corner at the point) are measured after layout, before the first paint.
- **`for` reflects.** `htmlFor` reflects to `for`, as `label.htmlFor` does, because the triggers find the region through the attribute: a property set by a framework (or before upgrade) moves the menu.
- **Targets.** The closest `[data-context-item]`. A region that marks none falls back to list items, rows, options, grid cells and tree items; once it marks some, only those count, so a day label or a heading in a marked list isn't a target.
- **The native menu stays reachable.** Shift with a right-click leaves the browser its own menu: Firefox already reserves that escape, so all engines now agree. Right-clicks, menu keys and long presses on a text field inside the region do too, because the native menu holds paste, spelling and autofill; a region that is itself editable (an editor) keeps the menu.
- **Modal dialogs.** A modal makes everything outside it inert. A menu outside the modal that holds its region could open but never take focus or clicks, so the triggers skip it: the native menu shows, and a development warning says to move the menu into the dialog.
- **The keyboard anchors to the focused element**, below it and aligned to its start, like a dropdown menu. It opens on the first item and doesn't animate.
- **The long press.** 500 ms, 10 px tolerance, touch and pen. While a finger rests, the menu carries `:state(pressing)` and a rule in an adopted document sheet turns off the iOS callout and text selection for the region. Nothing is written on the region: a region named by `for` has an id already, and a parent region is matched as `:has(> context-menu:not([for]):state(pressing))`. The class keeps a handle on its ElementInternals (it wraps `attachInternals()`), so it can set that state before the behavior has loaded. The click that follows is swallowed once. On Android, the native `contextmenu` from the long press opens the menu at once. `useLongPress` isn't used: its click swallowing would also eat the click on a menu item inside the region, and the triggers must run without the behavior.
- **Release after a long press.** The press began outside any popover, so the platform would light-dismiss the menu when the finger lifts (`pointerup` outside, the same "target" as `pointerdown`). The menu captures the pointer when it opens, so the release lands on it. Sliding onto an item highlights it, and lifting there picks it, as on iOS. The page doesn't scroll meanwhile (`touchmove` is canceled while the finger is down). On macOS and Linux the menu opens on the press of the right button, and its release would light-dismiss it the same way when it lands a subpixel outside the menu's corner (a real right-click in Firefox caught it). The menu captures that button too, and lets go once it has moved 4 px: then hover highlights, a release over an item picks it, and a release outside closes the menu, as on macOS. A Ctrl+click on macOS opens the menu on the press of the left button, so capture follows whichever button is down (`buttons !== 0`), and the request records it for press, drag and release. On Windows the menu opens on the release, and nothing is held.
- **The first open mounts the behavior** while the menu is already open (its chunk may still be loading). Every watcher that sets up an open (the press, drag and release listeners, the click guard, the resting-pointer guard) is immediate, so that first open behaves like the next ones.
- **The preview** is laid out by the element, not anchored. The menu goes under the lifted item, or above it when there is no room below. When there is room on neither side, the preview moves, and a tall one shrinks (to 50% at most) so both fit, and a full-width row shrinks to keep a 12 px margin. The layout keeps clear of the safe-area insets (the notch, the home indicator), which mechanics resolve from `env()` into `--safe-inset-*` on the host. The preview is sized from the item's layout box (`offsetWidth`/`offsetHeight`), not its transformed rect, so a press hint that scales the item doesn't make the copy wrap differently. `--preview-radius` is the item's own corner radius, so the skin starts and ends the preview with it. The move and fit are `--preview-x`, `--preview-y` and `--preview-fit` on the preview's `translate` and `scale`. Starting and ending clear them, so the preview lifts out of the item and settles back into it. The host must not become the preview's containing block, so mechanics force `transform`, `scale`, `translate`, `filter`, `backdrop-filter`, containment and `will-change` off on the host while the preview shows (`!important`, which wins from the shadow tree).
- **The copy** (`preview.ts`) is the element's own node, the documented exception in the contract §1.1. Ids, form names, `autofocus`, `autoplay`, popovers, dialogs, nested context menus, iframes and scripts are removed. It is `inert`, and the preview part is `aria-hidden`. The page's selectors don't match the copy outside its list, so each node's computed look (box, type, color, layout; not motion) is written onto it, up to 400 nodes. These are single-property CSSOM writes, which a strict CSP allows.
- **Dismissal.** Native light dismiss and Escape, Tab (which closes the tree itself, since after a pointer open focus sits on the host and Tab alone would move onto the first item), and, at the pointer or with the preview, scrolling the page or resizing the window, as native context menus do. With the preview, a press outside only dismisses: the page's `::backdrop` isn't hit-tested (popover backdrops take no pointer events), so the click that press causes on the page is swallowed. A press on the preview closes the menu.
- **Entrance.** Chromium resolves the popover's style while `showPopover()` runs, before `usePresence` sets `:state(starting)` in its watcher, so the entrance would start from the open style and dip instead of fading in. The element sets `starting` itself in `beforetoggle`. The very first open mounts the behavior in the same task (its chunk is fetched on idle): it jumps any transition to the entrance's first frame and still animates.
- **Submenus that are still loading.** A `<dropdown-menu>` records its opener only once its behavior has mounted. Until then, focus moving into it (keys pressed back to back on the first submenu of a page) would look like focus leaving the tree, so the tree check also counts the submenus of this menu's own items.
- **Removed while open.** The popover hides without events and the behavior unmounts; the unmount clears `target` and the name taken from it, and puts focus back where it was when it had fallen to the page.
- **Hover.** WebKit fires a `pointermove` when the menu appears under a resting mouse. The first move after opening only records where the pointer rests, so nothing lights up (and a keyboard open keeps its first item) until the pointer really moves.
- **Name.** The menu is named after its target through `internals.ariaLabelledByElements`, unless the author named it.
- **The menu itself** is the same as `<dropdown-menu>`: the APG keyboard map, typeahead, checkbox and radio items, the cancelable `select` (with `target`), `data-keep-open`, submenus with hover intent and the safe area, the click guard for disabled items and open submenus, focus recovery, and taking back what it wrote on unmount. The code is duplicated from `DropdownMenu.ce.vue` until the menu behavior moves to `@ui/core`.
- **Writes on author nodes:** as `<dropdown-menu>` for items and groups; `hidden` and `aria-hidden` on the preview part and the copy inside it; the inline `anchor-name` on a keyboard anchor while a closing menu can't use its implicit anchor. Never `class`, and `style` only for that `anchor-name`.

## Tests

`context-menu.test.ts` runs in both projects on all three engines. Right-clicks, keys and long presses are dispatched, since Firefox drops real input to parallel pages. A real right-click, real keys, and a real touch long-press (Chromium, CDP touch) cover the trusted paths. The real long-press and the real right-click in Firefox are what caught the light dismiss on release. The accessible name is checked in Chromium's accessibility tree (CDP).
