# `<view-stack>` — navigation stack with push/pop transitions and swipe-back (Soon lab 🔮)

Lab · pattern B. Plan §5.2. Status `experimental`; the docs page shows a "Limited availability" badge with its fallback.

## Anatomy
```html
<view-stack id="settings">
  <section data-view="root" aria-labelledby="t1"><h2 id="t1">Settings</h2>
    <button commandfor="settings" command="--push" data-view="wifi">Wi-Fi</button>
  </section>
  <section data-view="wifi" aria-labelledby="t2" hidden><h2 id="t2">Wi-Fi</h2>
    <button commandfor="settings" command="--back">Back</button>
  </section>
</view-stack>
```

## Behavior
- **Views** are element children with `data-view`. Exactly one is visible; the others are `hidden`. `--push` (`data-view`) shows the target and records the stack; `--back` pops.
- **Transitions:**
  - push slides in from the inline-end, and pop reverses it;
  - the optional `data-transition="zoom"` on the invoker grows the new view out of the invoker (morph);
  - element-scoped view transitions (`startViewTransition` on the host, Chrome 147 🔮), falling back to document view transitions (🆕), then to instant;
  - `:active-view-transition-type(push|pop)` for CSS.
- **Swipe-back:** on touch, dragging from the inline-start edge (a 20 px edge zone) reveals the previous view (a horizontal scroll-snap pager of [previous, current] created during the gesture, or a pointer drag + scrub of a paused animation). Releasing past 50%, or with velocity above 0.11 px/ms, pops. It must avoid fighting the browser's own edge-swipe navigation: inset the edge zone, and disable it when `history` integration is on.
- **History** (the `history` attribute): integrates with the Navigation API (🆕). Each push adds an entry (hash or state), and back/forward trigger pop/push. Without it, the stack is in-memory.
- **Focus:** after a push, focus moves to the new view's heading (`tabindex=-1`); after a pop, it returns to the invoker.
- **Large titles:** the optional `[data-part=large-title]` collapses into the header on scroll (a scroll-scene recipe).
- **Events:** `viewchange` (`detail: { view, previous, direction }`).

## API
- **Attributes:** `history`, `swipe-back` (Boolean, default true on touch).
- **Properties:** `view`, `stack`.
- **Commands:** `--push`, `--back`, `--reset`.
- **States:** `pushing`, `popping`, `swiping`, `can-go-back`.

## Tests
- Push/pop via commands.
- Focus management.
- The `viewchange` event.
- History integration (navigate back).
- Swipe-back via pointer steps.
- Instant under reduced motion.
- axe passes.

## Docs demos
Settings drill-down, zoom push from a grid tile, history-integrated stack (phone frame).

## Patterns
`navigation-stack`.
