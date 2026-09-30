# sortable-list

Reorderable lists: pointer, touch and keyboard dragging, screen-reader announcements, lists that exchange items, move buttons, and the order as a form value. User docs live in `apps/website/content/elements/sortable-list.md`; the behavior spec is `docs/specs/sortable-list.md`.

- **APG pattern:** none for drag and drop. Handles follow the drag and drop library's accessible draggable (a described button); move buttons follow the [rearrangeable listbox example](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/examples/listbox-rearrangeable/)'s idea of explicit move controls (WCAG 2.5.7)
- **Headless pattern:** B, enhance native children (docs/plan.md §3.2)
- **Status:** experimental

## Anatomy

```html
<sortable-list name="priority" group="board">       <!-- role group; a label here names the group -->
  <ul aria-label="Tasks">                              <!-- or any element with data-part="items"; name the list -->
    <li data-value="docs">                             <!-- items: the list's element children -->
      <button type="button" data-part="handle"></button>  <!-- optional; named "Move {item}" when unnamed -->
      Write docs
      <button type="button" commandfor="…" command="--move" data-to="up" aria-label="Move up">↑</button>
    </li>
  </ul>
</sortable-list>
```

Shadow template: the default slot only. `mechanics.css` makes the host a block.

## Files

| File | What |
|---|---|
| `schema.ts` | Props, events, commands, states, the anatomy, and the document mechanics (see below). The class adds `formDisabledCallback` and the read-only `value`. |
| `SortableList.ce.vue` | The list and its items, the drag controller, the form value, `--move`, drag states, handle names, strings |
| `shared.ts` | Module-level: strings and templates, item and list names, DOM arrangement, FLIP, the group registry, the commit |
| `fieldset.ts` | Hands `formDisabledCallback` (on the class) to the mounted component, without importing Vue or the DOM into the schema |

## Decisions

- **The drag runs on `useSortable`** (`@ui/core`, on `@dnd-kit/dom`): sensors, auto-scroll, the lifted item in the top layer, shifts, the drop, and the live-region announcements. Its options are getters, so `group`, `mode`, `handle` and the strings change without starting it over (a new `group` moves the list to that group's manager). A grip starts a drag after 3 px; an item without a grip after a 250 ms press.
- **One commit per move.** A drag asks each list whose order would change with `beforereorder` at the drop, before its animation (`onBeforeReorder`; the list the item leaves first; cancelable). A refusal makes the drop a cancel, so the item flies back with the drop animation. After the drop the controller reports once per list whose order changed; the reports are collected per item and committed in a microtask: items, form value and move buttons update synchronously, then `reorder` on each list. So a `reorder` listener already reads the new form value. `--move` asks and commits the same way (a refused move stays put).
- **`reorder.detail`**: `{ item, value, from, to, fromList, toList, order, items, reason }`. `order` is that list's `data-value`s in the new order (what a framework stores), `items` the elements, `reason` `drag` or `command`. A move between lists fires on both lists, each with its own `order`.
- **Modes.** `dom` keeps the nodes the drag moved (the controller uses `moveBefore()` for its own moves; `--move` does too, and gives focus back where `moveBefore()` is missing). `event` lets the controller put the DOM back after the drop; `--move` doesn't touch the DOM. The form value always follows the DOM, which the framework owns in `event` mode.
- **Drag states.** The library marks the lifted item with `data-dnd-dragging`; a MutationObserver per list sees it, and the group registry sets `:state(dragging)` on every list of the group, `:state(over)` on the list that holds the item now, and `:state(instant)` when a keyboard picked it up. Items and the form value are read again only once the drag settles.
- **Canceled drags between lists.** The library puts a canceled item back only inside the list it started in; `useSortable` puts it back in its origin list and index before the drop animation, and the cancel message counts it there.
- **Strings.** `announcements` is JSON: one set (`start`, `over`, `drop`, `cancel`, `move`, `instructions`, `handle`), or sets keyed by language tag, picked by the closest `lang` (exact, then primary subtag). `{item}`, `{position}`, `{total}` and `{list}` are filled in, numbers in the language's digits. Lists with a `group` default to messages that name the list. `{item}` is the item's `aria-label`, `aria-labelledby` or `data-label`, else its text without handles, buttons, fields and `aria-hidden` decoration.
- **Announcements go through `useLiveRegion`** (in `useSortable`): the library's own live region is appended to `<body>`, which is inert while a modal dialog is open; the shared region follows focus into the dialog. The callbacks get `{ item, sourceList, targetList }`, so `{list}` names the right list, and `over` is built once the item has moved (after 500 ms of rest, as the library does).
- **Focus during keyboard drags.** The library moves the carried item with a plain insert, which drops focus to `<body>`; `useSortable` gives it back to the grip (`preventScroll`) after every move of a keyboard drag. Keyboard drags don't animate: the controller turns the items' shift transition off for their length.
- **Activator ARIA.** The library writes `aria-pressed="false"` and the deprecated `aria-grabbed` on every activator, which makes a grip a toggle button at rest. `useSortable` removes both at rest and keeps `aria-pressed="true"` while the item is lifted. Author toggle buttons inside items are left alone.
- **Handles without a name** (no label, no letters or digits: an icon or "⠿") get `aria-label="Move {item}"`, kept in step with the item's text. The element remembers the label it wrote (module-level, so it follows the handle across lists) and stops managing it once someone else changes it.
- **Items without handles** become the drag source themselves, and the library gives them `role="button"`, which a `<ul>`/`<ol>` can't hold (axe `list`). Such lists hold their items in a `<div data-part="items">`; a dev warning says so. Touch picks them up after the library's 250 ms long press.
- **Move buttons** (`--move`): the item is `data-value` or the item the button sits in; `data-to` is `up`, `down`, `start`, `end`, an index from 0, `previous-list` or `next-list`; `data-list` names another list of the same group (default `data-to`: `end`). Buttons that would do nothing are `aria-disabled` (they keep focus). Moves by pointer glide (FLIP, 250 ms `--ease-out`); keyboard moves and reduced motion are instant. Each move is announced politely through `useLiveRegion`. Misconfigured buttons warn only when pressed: at load, a list a button names may not have registered yet.
- **Forms.** Form-associated, `role="group"`: one `FormData` entry per item with a `data-value`, under `name`, in order; the ordered values are the restore state (back/forward restores the order). After `reorder`, a person's move fires native `input` and `change` on every list whose order changed (`mode="dom"` only: in `event` mode the value changes when the framework renders). `value` (read-only) is the order. Reset brings back the first order, pulling items back from other lists of the group: a form resets its lists in one task, so each list reads the DOM first and leaves items that belong to another list's first order to that list. The first order is kept per host in a module WeakMap, so it survives a real disconnect and reconnect. In `event` mode reset does nothing; the framework handles the form's `reset` event. `disabled` and a disabled fieldset (`formDisabledCallback`) turn dragging and moving off.
- **CSP.** The library would inject `<style>` elements, which a strict `style-src` blocks. `useSortable` takes its rules over: the drag feedback rules are adopted once per root as a constructable sheet (`@layer ui.mechanics`), the grabbing cursor and the selection block only during a drag. The element's own document mechanics add `touch-action: none` and no text selection or callout on handles (and on handle-less items on touch screens).
- **Base popover styles** reach the lifted item (it becomes a manual popover). The skin sets every property the base `[popover]` rule sets.
- **Motion** (DESIGN.md, Sortable): shifts and the drop at 250 ms `--ease-out`, instant under reduced motion (the library's own check). Keyboard drags don't shift the other items (`useSortable` turns their transition off while one runs). The skin's lift (2% scale) and landing follow the same values and skip `:state(instant)`. The lifted item keeps `will-change: translate` while it follows the pointer.
