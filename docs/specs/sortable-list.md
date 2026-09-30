# `<sortable-list>` — reorder with pointer, touch and keyboard

Wave 3 · pattern B. Plan §6.9.

## Anatomy
```html
<sortable-list name="priority" group="board" aria-label="Tasks">
  <ul>
    <li data-value="a"><button data-part="handle" aria-label="Move Write docs">⠿</button> Write docs</li>
    <li data-value="b"><button data-part="handle" aria-label="Move Ship v1">⠿</button> Ship v1</li>
  </ul>
</sortable-list>
```
- Items are the element children of the first list (`ul`/`ol`) or of `[data-part=items]`. Handles are optional (`[data-part=handle]`). Without handles, the whole item drags, via touch after a long-press delay to allow scrolling.

## Behavior
- **Wiring:** `useSortable` (`@dnd-kit/dom` 0.5): pointer, touch and keyboard sensors; the Accessibility plugin (live-region announcements, localizable via `announcements` or `lang`); AutoScroller; Feedback (the drag overlay moves to the top layer).
- **Keyboard:** focus a handle or item, Space/Enter picks up, arrows move, Space/Enter drops, Esc cancels and restores the original position.
- **Modes:**
  - `mode="dom"` (default, plain HTML): the element moves the author nodes, using `moveBefore()` where available so state (focus, iframes, media) survives. This is the documented exception to "never re-parent".
  - `mode="event"`: DOM moves are reverted after drop and only `reorder` is reported, so the framework re-renders.
- **Groups:** lists with the same `group` exchange items (kanban). `reorder` `detail: { item, value, from, to, fromList, toList, order }`; cancelable `beforereorder` to veto.
- **Form value** (form-associated, `name` on the host): the ordered `data-value`s (as FormData entries under `name`, repeated). Reset restores the initial order.
- **Motion** (DESIGN.md, Sortable; this spec follows DESIGN): item shifts and the drop use `--ease-out` at 250 ms, not a spring: a drop lands where the pointer let go, with no momentum to carry into a bounce. Keyboard moves don't animate (keyboard-initiated actions never animate). Under reduced motion: instant.
- **WCAG 2.5.7:** recipes include move-up/move-down buttons; the `--move` command (`data-value` + `data-to="up|down|start|end"`) supports them.

## API
- **Attributes:** `name`, `group`, `mode`, `orientation` (`vertical` | `horizontal` | `grid`), `disabled`, `announcements` (JSON), `handle` (selector override).
- **Events:** `beforereorder`, `reorder`.
- **Commands:** `--move`.
- **States:** `dragging`, `disabled`.

## Tests
- Keyboard reorder + announcements.
- Pointer drag with steps reorders.
- Esc cancels.
- `mode="event"` reverts the DOM.
- Groups move items between lists.
- Form value + reset.
- `--move` command.
- `moveBefore` preserves focus where supported.
- axe passes.

## Docs demos
Todo list with handles, horizontal chips, grid of photos, kanban board (three lists), framework mode (event).

## Patterns
`sortable`, `kanban`.
