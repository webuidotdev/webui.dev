# `<scroll-area>` — scroll container states and affordances

Wave 1 · pattern B. Plan §6.8.

## Anatomy
```html
<scroll-area aria-label="Recent activity" axis="y">
  …content…
</scroll-area>
```
- The host is the scroller: mechanics `overflow: auto` on the chosen axis, `overscroll-behavior: contain` (unless `chain`), and `scrollbar-gutter` configurable.
- The shadow template is `part="sentinel-start"`, then `<slot>`, then `part="sentinel-end"`. The sentinels are 1 px, `pointer-events: none`, placed to detect the edges (for x/y).

## Behavior
- **States** from `useScrollState`: `overflow-x`, `overflow-y`, `at-start`, `at-end`, `scrolling`, `scrolled` (not at start), and `direction-up`/`direction-down` (for bars that minimize on scroll).
  - With `scroll-state(scrollable)` queries (🔮 Chrome), the skin can use them directly; the states are the cross-browser fallback.
- **Focusable region:** if the content has no focusable element and it overflows, set `tabindex=0` on the host (an allowed host attribute) and require an accessible name (warn in dev). Keyboard scrolling is native.
- **Stick-to-bottom** (`stick-to-bottom` attribute) for chat and logs:
  - stays pinned to the bottom when new content arrives, unless the user scrolled up;
  - exposes `:state(detached)`;
  - `--jump` scrolls to the latest (smooth unless reduced motion);
  - `overflow-anchor` handling;
  - fires `detachedchange`.
- **Scroll-to:** the `--jump` command with `data-to="start|end"`.
- **Named timeline** `--scroll` on the host (`scroll-timeline`), for progress bars and effects.
- **Native scrollbars:** the skin uses `scrollbar-color`/`scrollbar-width` (🆕); there are no custom scrollbar elements.

## API
- **Attributes:** `axis` (`y` default | `x` | `both`), `stick-to-bottom` (Boolean), `chain` (Boolean: allow overscroll chaining).
- **Events:** `detachedchange` (stick-to-bottom). **Commands:** `--jump`.
- **States:** as listed above.
- **Parts:** `sentinel-start`, `sentinel-end`.
- **Timeline:** `--scroll`.

## Skin
Edge fades via `mask-image` gradients shown when `:not(:state(at-start))` / `:not(:state(at-end))`, scrollbar colors, a focus ring for the focusable region, and horizontal shelf peeking (16–32 px).

## Tests
- States update on scroll (await `scrollend`).
- Direction states.
- `tabindex` is added only when needed.
- Stick-to-bottom follows appended content and detaches on user scroll.
- `--jump`.
- axe passes.

## Docs demos
Vertical list with fades, horizontal shelf with peeking cards, minimizing header/tab bar driven by direction states, chat scroller with streaming text, reading progress bar bound to the `--scroll` timeline.

## Patterns
`shelf`, `minimizing-tab-bar`, `sticky-header`, `chat-scroller`.
