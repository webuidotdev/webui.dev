# `<pop-over>` — anchored popover, hover card, adaptive sheet

Wave 1 · pattern A (the host is the popover) · flagship ★. Plan §6.2.

## Anatomy
```html
<button commandfor="actions" command="toggle-popover">Actions</button>
<pop-over id="actions" popover placement="block-end span-inline-end" adaptive="(width < 40rem)" morph>
  <div class="panel">…</div>            <!-- first element child = the panel (you style it) -->
  <span data-part="arrow"></span>        <!-- optional -->
</pop-over>

<a href="/u/ada" interestfor="card">Ada</a>
<pop-over id="card" popover="hint">…hover card…</pop-over>
```
- The host is the positioner: top layer, anchored, UA popover chrome reset in mechanics (`inset: auto; margin: 0; border: 0; padding: 0; background: none; color: inherit; overflow: visible`). The author must add the `popover` attribute. If it's missing, the element sets `popover="auto"` itself and warns in dev.

## API
- **Attributes/props:**
  - `placement` (logical `position-area` keywords; default `block-end span-inline-end`), `offset` (length, default `8px`), `flip` (Boolean, default true), `match-width` (Boolean);
  - `adaptive` (media query: when it matches, use the sheet presentation);
  - `morph` (Boolean);
  - `open` (reflects `:popover-open`; setting it shows or hides).
- **Methods:** native `showPopover`/`hidePopover`/`togglePopover` (inherited from HTMLElement).
- **Events:** native `beforetoggle`/`toggle` only.
- **States:** `open`, `starting`, `ending`, `sheet`, `instant`, `side-*`, `align-*`.
- **Parts:** none in anchored mode. In sheet mode the shadow template gains `part="sheet-backdrop"` + `part="sheet-track"`, as in `sheet-view`.
- **CSS vars:** `--transform-origin`, `--anchor-width`, `--available-height` (computed on open).

## Behavior
- **Anchoring (`useAnchor`).**
  - Implicit anchors come from the invoker (`commandfor` / `popovertarget` / `interestfor` source). Otherwise a unique `anchor-name` is written on the invoker and `position-anchor` goes into the `:host` rule.
  - Flips via `position-try-fallbacks: flip-block, flip-inline`. Resolved side/align → states + `--transform-origin`.
  - Engines without anchor positioning fall back to the sheet presentation on phones and a centered presentation elsewhere.
- **Presence:** enter/exit via `usePresence`. In browsers without `overlay`, keep the host rendered with `:state(ending)` until animations finish.
- **Nested popovers** follow native `popover="auto"` stacking.
- **Adaptive:** when `adaptive` matches, switch to the sheet presentation (`:state(sheet)`) using `useSnapEngine` + `usePointerDrag`. The panel is the same light-DOM element. Detents are `content` by default.
- **Morph:** with `morph`, opening runs a view transition from the invoker's box to the panel (element-scoped when available, otherwise document), and closing reverses it. Reduced motion means none.
- **Hover card:** `popover="hint"` or `manual` + `interestfor`. Interactive content is allowed and linked via `aria-details` (added natively; set it only in the polyfill path). Long-press on touch.
- **Focus:** native popover focus return. `autofocus` inside the panel for menus/forms.

## Motion
Enter 200 ms `scale(0.95)` + opacity from `--transform-origin`, `--ease-out`; exit faster. A morph uses a view transition group. The skin sets these values; the element only sets states.

## Platform
- Features: `popover` 🆕, `invoker-commands` 🆕, `anchor-positioning` 🆕, `interest-invokers` 🧩, `popover-hint` 🔮, `starting-style` 🆕, `overlay` 🔮, `view-transitions` 🆕, `element-scoped view transitions` 🔮.
- Guides: position-aware-tooltips, interest-triggered-action-previews, animate-to-from-top-layer, declarative-dialog-popover-control.

## Skin
- Panel: material raised, `--shadow-2`, radius `--popover-radius`, padding; arrow via `[data-part=arrow]` positioned with the anchor (🔮 anchored container queries for flipping).
- Sheet-mode styles under `:state(sheet)`.
- Enter/exit transitions from `--transform-origin`.

## Tests
- Opens from a `commandfor` click and is anchored (`position-area` applied).
- It flips near the viewport edge (side state).
- Light dismiss and Esc close it; focus returns.
- `interestfor` hover opens it after the delay (polyfill path too).
- `adaptive` switches presentation when the viewport is resized (`page.viewport`).
- `morph` falls back instantly under reduced motion.
- axe passes.

## Docs demos
Basic menu-like popover, placements playground, hover card, form in popover, adaptive popover → sheet on phone (device frame), morphing popover, nested popovers.

## Patterns
`morph-popover`, `action-sheet`, `hover-card`.
