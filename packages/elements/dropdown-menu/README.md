# dropdown-menu

A menu of actions on a native popover: arrow keys, typeahead, checkable items, submenus with a safe hover path, and focus that returns to its button. User docs live in `apps/website/content/elements/dropdown-menu.md`; the behavior spec is `docs/specs/dropdown-menu.md`.

- **APG pattern:** [Menu button](https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/) and [Menu](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/) (without a menubar)
- **Headless pattern:** A, the host is the popover (docs/plan.md §3.2)
- **Status:** experimental

## Anatomy

```html
<button type="button" commandfor="file-menu" command="toggle-popover">File</button>
<dropdown-menu id="file-menu" popover>
  <button type="button" aria-keyshortcuts="Meta+N"><span>New file</span><kbd aria-hidden="true">⌘N</kbd></button>
  <button type="button" role="menuitemcheckbox" aria-checked="true">Show hidden</button>
  <div role="group"><span>Sort by</span>
    <button type="button" role="menuitemradio" aria-checked="true">Name</button>
  </div>
  <hr>
  <button type="button" commandfor="share-menu" command="toggle-popover">Share…</button>
</dropdown-menu>
<dropdown-menu id="share-menu" popover>…</dropdown-menu>
```

Items are the element's children (and its groups' children) that are `<button>`s or have a menu item role. No shadow parts: the template is the default slot.

## Files

| File | What |
|---|---|
| `schema.ts` | The schema, and the `DropdownMenu` class: registers the host in the menu model, adds `popover="auto"` when missing, starts the modality listeners and preloads the behavior chunk at idle |
| `DropdownMenu.ce.vue` | Behavior: items and ARIA, keyboard, activation, pointer and safe area, anchoring, presence, morph, focus return |
| `mechanics.css` | UA popover chrome reset, default anchoring, scrolling, the ending state |

The menu model and one menu's behavior (items and their ARIA, the keyboard map, typeahead, activation, hover intent with the safe area, focus recovery, closing the tree) are `@ui/core`'s `useMenu` and menu model (`controllers/menu.ts`), shared with `context-menu`. The popover host lifecycle (open state, presence, anchoring, aria-expanded and aria-haspopup on invokers) is `usePopoverHost`. The host `role` attribute comes from the schema's `roleAttribute`.

## Decisions

- **Native first.** The platform opens the menu from its invokers, light-dismisses it, closes one level per Escape, keeps a submenu's parent open (popover nesting through the invoker or `showPopover({ source })`) and returns focus when focus is inside. The element adds only the APG keyboard map, the item semantics, the pointer behavior and anchoring.
- **Role.** `role="menu"` comes from ElementInternals, and the attribute is also filled in on mount when missing: axe-core and testing libraries read only attributes (axe 4.13 reports every item under `aria-required-parent` otherwise), and authors' selectors can rely on it. Chromium's accessibility tree was checked to expose the menu, named after its button.
- **Name.** The menu is named after the element that opened it through `internals.ariaLabelledByElements` (supported in all three engines), unless the author set `aria-label` or `aria-labelledby`. No ids are written.
- **Writes on author nodes:** `role` (menuitem when missing), `aria-checked` (false when missing, then toggled), `tabindex` (roving), `aria-haspopup="menu"` and `aria-expanded` on buttons and items that open a menu, `aria-labelledby` and an `id` on unnamed groups (from their first child that isn't an item), `tabindex="-1"` and `role` on the host when missing, the temporary inline `anchor-name` while an exit runs, the temporary `id` and view-transition name `webui.dev/transitions` gives a morph pair, and, during a morph, the `dropdown-menu-morph` view-transition class on the button and the host through an adopted sheet (with a temporary `id` when one has none). Never `class`, and `style` only for that `anchor-name`. On unmount the element takes off what it added: item roles, the default `aria-checked="false"` (a state the person chose stays), the roving `tabindex`, `aria-haspopup` and `aria-expanded` on items and invokers, group `aria-labelledby` and made-up label ids, the host's `role` (written at connect by `roleAttribute`, taken back on removal) and `tabindex`. An opener that had no `style` attribute before the named anchor loses the empty one `removeProperty()` leaves behind (`useAnchor` does this now).
- **Focus intent.** Whoever opens a menu says where focus goes (the core menu model's `intents`): the first item for Enter, Space and ArrowDown, the last item for ArrowUp, the menu itself for a pointer open (so no item lights up until the pointer or a key picks one), and nowhere for a submenu that hover opened (focus stays on its item until the pointer moves in). `openMenu()` focuses at once; the native command path (Enter on the button) is handled when the open is confirmed.
- **Highlight is focus.** Hover focuses the item under the pointer (`preventScroll`, and no `scrollIntoView`: only keys scroll a long menu, so content never moves under a still pointer), so the keyboard continues from wherever the pointer left off, and one `:focus` rule styles both. Leaving the menu with the pointer hands focus to the host, unless a submenu is open.
- **Hover intent and the safe area.** A submenu opens 100 ms after the pointer rests on its item. When the pointer leaves that item, the menu builds a polygon from the exit point to the submenu's near and far corners (`safeArea()`); moves inside it are ignored, so a diagonal path across other items keeps the submenu. Resting inside it for 300 ms hands over to the item under the pointer (`elementFromPoint`). Another item under the pointer outside the area closes the submenu at once.
- **A click on an item whose submenu is open** keeps it open (Enter or Space moves focus into it). The click is canceled in a capture listener on the window while the menu is open: the invokers polyfill runs commands from a capture listener on the document, so a host listener would be too late. Disabled items are guarded the same way, so their commands and links never run.
- **Selection.** `select` fires on the item's menu, bubbles, and is cancelable; `detail.checked` carries the new state of checkbox and radio items. Canceling keeps the menu open and the item unchanged; it doesn't stop the item's own command or link (cancel the click for that). Otherwise the whole tree closes from its root, unless `data-keep-open` is on the item or an ancestor inside the menu.
- **Focus return.** The platform restores focus when focus is inside. Safari doesn't focus buttons on click, and a press on the page drops focus to the body, so after a close the element focuses the opener whenever focus was inside the tree and nothing holds it now.
- **Leaving the tree.** Focus moving outside the tree (Tab, Shift+Tab) closes it from the root, except a press on the menu's own button: Chromium, Firefox and Android focus it on pointerdown, and its toggle command closes the menu right after (closing on the focusout would let that command reopen it). WebKit's Tab can move focus out of the page (buttons aren't in the tab order without full keyboard access), so a focusout to nowhere right after Tab closes it too; the window merely losing focus doesn't.
- **Focus recovery.** When a framework re-renders the items while the menu is open and removes the focused one, focus would fall to the body, out of reach of the menu's keys. The item observer moves it to the item now in that place (or the last one, or the host).
- **Arrow keys on the button.** The element listens to keydown on its toggle invokers (outside any menu). They are known before the first open (`invokersOf()`), and the behavior mounts on their focus.
- **Modality from the start.** The class starts the keyboard/pointer listeners at connect: a keyboard open that happens before the behavior has loaded (replayed on mount) still lands on the first item and is instant.
- **Placement.** Empty `placement` and `offset` mean `block-end span-inline-end` and 6px for a root menu, `inline-end span-block-end` and 2px for a submenu (the skin pulls a submenu up by the menu padding so its first item lines up with its opener; the margin flips with the menu). Anchoring, the named anchor while leaving, the RTL mirroring of `position-area` keywords in subtrees whose direction differs from the root, and the unanchored centering all work as in `pop-over`.
- **Instant.** Keyboard-initiated opens and closes, morphs, and a menu open when the behavior mounts carry `:state(instant)`.
- **Morph** only for root menus opened from a pointer, as in `pop-over`: the live `toggle-popover`/`show-popover`/`hide-popover` command is canceled and replayed inside `useViewTransition` with the button and the menu as the pair and the `dropdown-menu-morph` type. Both carry the `dropdown-menu-morph` view-transition class while it runs, through an adopted document sheet (a group takes the class of the element it ends on, and a class set from the shadow `:host` rule is tree-scoped, so the document's `::view-transition-group(*.…)` would not see it); the skin selects `*.dropdown-menu-morph`, so other named elements on the page (a sticky header) are left alone.
- **Size.** Anchoring, presence, roving focus, typeahead and transitions put it with the complex elements (`tooling/scripts/size.mjs`).

## Tests

`dropdown-menu.test.ts` runs in both projects on all three engines. Geometry tests (anchoring, the safe area) add a few layout rules of their own, since tests never load the skin. The safe area is driven with dispatched pointer events at measured coordinates; hover intent also runs with real input (`userEvent.hover`). The accessibility-tree check runs on Chromium (CDP).
