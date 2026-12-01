# sheet-view

A draggable sheet inside the author's `<dialog>` or `[popover]`: detents, touch and trackpad through native scroll snap, mouse drags with springs, animated close paths, a keyboard handle, nesting and the on-screen keyboard. User docs live in `apps/website/content/elements/sheet-view.md`; the behavior spec is `docs/specs/sheet-view.md` (plan §6.1).

- **APG pattern:** [Dialog (Modal)](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/), from the native `<dialog>`; non-modal sheets are `popover="manual"` or `<dialog open>`
- **Headless pattern:** C, enhance the native container (docs/plan.md §3.2)
- **Status:** experimental

## Anatomy

```html
<button commandfor="share" command="show-modal">Share</button>
<dialog id="share" closedby="any" aria-labelledby="share-title" autofocus>
  <sheet-view detents="medium large">                    <!-- the only child of the container -->
    <article>                                           <!-- the panel: the one element child -->
      <button data-part="handle" aria-label="Resize sheet"></button>   <!-- optional grabber -->
      <h2 id="share-title">Share</h2>
      <button commandfor="share" command="close">Done</button>
    </article>
  </sheet-view>
</dialog>
```

Shadow template: a `data-shield` layer (fixed, under the panel, unpainted), `part="track"` (spans the scroll content; holds the snap markers), then the default slot. The scrim is the container's own `::backdrop`.

## Files

| File | What |
|---|---|
| `schema.ts` | The schema and the document mechanics: the container becomes a transparent full-viewport layer that publishes `--sheet-progress` to its `::backdrop`, and open sheets declare the `--sheet` scroll timeline |
| `SheetView.ce.vue` | Behavior: open and close, detents, mouse drags, handle, commands, nesting, keyboard inset, morph |
| `mechanics.css` | The host as a grid scroll-snap viewport, the markers, the panel's track |
| `detents.ts` | `detents` → marker offsets (CSS lengths) |
| `physics.ts` | The drawer tween and the release spring, for scroll positions |
| `scroll-fallback.ts` | Lazy: scrubs the `--sheet` keyframes where scroll timelines are missing (Firefox) |
| `top-layer.ts` | Native layers opened above the sheet (popovers, select pickers, modal dialogs), in opening order |

## Decisions

- **Geometry.** The host is a grid: a viewport-sized spacer row, then the panel's `max-content` row (an `auto` row would stay at a scrolling panel's zero minimum, because the `100%` row takes all the free space). The track spans both rows and holds one 1px marker per detent plus the closed one. Markers, not the track or the panel, are the snap targets: WebKit and Firefox drop snap positions past the scroll range, and Chromium treats a snap area taller than the viewport as "covering" and stops snapping inside it. Offsets are clamped to the end of the content in CSS (`min(100cqb + d, 100%)`).
- **Detent offsets are CSS.** The host is a size container: `medium` is `50cqb` (or `50cqi` for drawers), percentages become `cqb`/`cqi`, lengths stay as written, `large` and `content` rest at the end of the panel. The keyboard inset shrinks the host, so every detent moves above the keyboard with no measuring.
- **Own motion drives the scroll position.** Opening, closing and detent changes animate `scrollTop` per frame with `--duration-sheet` and `--ease-drawer` (read from the tokens; 500 ms and `cubic-bezier(0.32, 0.72, 0, 1)` without them), exits at `--duration-exit-factor`. Native smooth scrolling can't take a curve or a duration. The scroll-driven effects follow every frame. Keyboard-initiated handle moves jump; open and close animate as the spec asks, Escape included.
- **Snapping off, through the host rule.** While the element moves the sheet itself (animations, mouse drags) the per-instance `:host` rule sets `scroll-snap-type: none`, and restores the axis after. Contract §4.1 routes this through `:state(dragging)` and mechanics CSS; here `dragging` also covers touch drags, which must keep native snapping.
- **Mouse release.** Faster than 0.11 px/ms commits in that direction (or closes), to the detent nearest the momentum projection (Apple's d = 0.998), at least one detent on; slower settles on the nearest. A spring solved in `physics.ts` (Motion's perceptual mapping, no Motion import) starts at the release velocity: `{ 0.5, 0.2 }` after a flick, `{ 0.4, 0 }` otherwise and always under reduced motion. Past the largest detent the scroll position stays on that detent and only the rubber band moves: a paused, additive Web Animation of `translate`, never its style.
- **Springs at the ends of the scroll range.** The browser clamps a spring's overshoot there. Toward closed, the run ends as soon as the scroll reaches closed, so the container closes when the sheet is out of sight (not when the unclamped spring settles). Past the open end, the overshoot goes to a second additive `translate` animation, so the flick's bounce shows instead of a dead stop.
- **Close paths animate first.** `cancel` (Escape, back gestures, `requestClose()`) and `close`/`hide-popover` commands are intercepted by a listener that the capture-phase handler adds to the container (they don't bubble): it runs after the app's own listeners, so an app that cancels still wins. `method="dialog"` submits bubble, so that decision is made at the window (or the shadow root the event stops at), after delegated listeners on ancestors such as a framework root. The value mirrors the browser's: a submitter's or invoker's `value` attribute (buttons and inputs), or `x,y` for an image button. `request-close` keeps its native `cancel` and only its value is remembered. The exit then closes with the invoker's or submitter's value. A direct `close()` closes at once. `requestClose(value)` from app code animates but can't keep `value`: set `returnValue` first.
- **Escape** is handled on keydown (`useDismiss` with `closeWatcher: false`), because Chromium makes a repeated `cancel` non-cancelable. It calls `requestClose()`, so apps get their cancelable `cancel` and the animation follows. Presses outside the panel are hit-tested against the panel (the full-viewport container is always hit) and light-dismiss when `closedby="any"` or the popover is `auto`/`hint`.
- **Native layers above the sheet.** The dismiss controller only knows registered layers. `top-layer.ts` records the opening order of popovers and dialogs (`beforetoggle`/`toggle`, and the `open` attribute where dialogs have no toggle events). While an auto or hint popover, an open select picker or a modal dialog (not `closedby="none"`) sits above the container, the sheet declines Escape, so the key's close request reaches that layer. Presses inside any popover, picker or modal dialog above it count as inside (`ignore`).
- **Swipes that reach closed** call `requestClose()` too; an app that cancels gets the sheet back on its detent. `dismissible="false"` takes the closed marker out of snapping.
- **`detent`** is the detent to open at and, while open, the one the sheet rests on. It returns to the opening value when the sheet closes, so each presentation starts where the author said. `detentchange` fires for gestures, commands and the handle, not for property writes or opening.
- **Handle.** Click cycles through the detents; the arrow keys toward the open edge grow it, Home and End go to the smallest and largest. It gets `aria-expanded` (true at the largest detent) and a filled-in English `aria-label` with a dev warning when unnamed; each step announces the new height as a percentage through the live region (`Intl.NumberFormat`, the page's `lang`).
- **Invokers.** `--expand` and `--collapse` invokers get `aria-disabled="true"` at the extremes. The element removes it only from invokers it disabled itself. Invokers pressed with Enter or Space (a trusted click with `detail` 0, seen at the window before an invoker polyfill's document listener) make `--expand`, `--collapse` and `--detent` jump.
- **Exits.** `ending` is on from the start of an exit until the container closes. A sheet that opened with `morph` closes back into its invoker in a view transition while the invoker is connected and visible; swipes still slide out toward the edge. Under reduced motion the element waits for the host's own transitions while `ending` is on (the skin's crossfade), and closes at once without a skin.
- **Nesting.** Capture-phase `beforetoggle`/`toggle` listeners and an `open` observer on the panel count the open sheets nested in it: `:state(covered)` and `--nested-count`, always written on the host (`0` when nothing covers it), so a nested sheet never inherits its parent's count. The skin binds the indent to the upper sheet's timeline with `timeline-scope: --sheet` on the covered panel. Three deep, that name is ambiguous and the skin's static values apply.
- **The scrim is the native `::backdrop`.** Authors style the container's `::backdrop` as for any dialog; the skin writes `opacity: var(--sheet-progress)` there. `--sheet-progress` (0 closed, 1 at the end of the travel) is a non-inheriting custom property, registered from script (`@property` is ignored in the shadow roots the mechanics are also adopted into), that the behavior animates on the container with a Web Animation on a `ScrollTimeline` of the host, so each nested sheet's backdrop follows its own sheet; `::backdrop` takes it with `--sheet-progress: inherit`. Binding `::backdrop` to a named timeline directly works only in Chromium (DESIGN.md); a CSS animation on the container, on a named timeline the container scopes to itself, stayed unresolved in WebKit (CI, 29 Nov 2026); an inherited property would restyle the whole panel every frame. Without `ScrollTimeline` the animation stays paused and the fallback sets its time from the scroll position. The animation runs on the main thread: under a long task the scrim can trail the panel by a frame, while the panel itself moves with native scrolling.
- **Timelines in document scope.** The document mechanics declare `scroll-timeline: --sheet` on open sheets only: names are tree-scoped, so a declaration in the shadow `:host` rule wouldn't resolve for the skin, and one open sheet keeps `timeline-scope: --sheet` on `body` unambiguous.
- **Firefox** has no scroll timelines: `scroll-fallback.ts` (and Motion's `scroll()`) loads only there and scrubs the container's `--sheet-progress` and a covered panel's indent. Its `refresh()` runs synchronously on open, before the first frame.
- **Wheel over the dimmed page** is canceled: the shield under the panel is fixed, so its scroll chain would skip the sheet and scroll the page behind a modal. Touch can't pan it (`touch-action: none`). It paints nothing: the scrim is `::backdrop`, which the full-viewport container covers, so it is never hit.
- **Moves.** A remove and re-insert in the same task keeps the component, but browsers rebuild the scroll box at 0. The container observer puts the sheet back on its detent in its own microtask, before the reset's `scroll` event (and, in WebKit, a `scrollend`) could be read as a swipe to closed, and checks again after the next layout. A later reconnect mounts again and places the sheet without animation.
- **Non-modal clearance.** A `popover="manual"` or non-modal dialog sheet leaves the page usable, so the element adopts a document-level sheet, `@layer ui.mechanics { :root { scroll-padding-block-end: <detent height> } }` (block-start for top sheets), while it is open: focused page content scrolls clear of it (WCAG 2.4.11). Rebuilt with `replaceSync`, removed on close. Drawers cover no scrolled edge and add none.
- **Opened before it mounted** (open at load, a lazy chunk still loading, a move): the sheet is placed on its detent at mount, without the enter motion.
- **Writes on author nodes:** `aria-label` (when missing) and `aria-expanded` on the handle, `aria-disabled` on `--expand`/`--collapse` invokers (removed only where it set it), and the temporary `id` and view-transition name `webui.dev/transitions` gives a morph pair. The container's layout comes from an adopted sheet. Never `class` or `style`.

## Known limits

- Touch past the largest detent: when that detent is below the panel's end, native scrolling follows the finger 1:1 to the panel's end and snaps back; at a terminal detent it stops hard (`overscroll-behavior: none`). Only mouse drags rubber-band there. Capping the scroll range would need the panel to scroll inside itself.
- Own motion (enter, exit, detent changes, release springs) writes `scrollTop` per frame on the main thread; a long task while it runs drops frames. The scroll-driven effects follow on their own.
- `top-layer.ts` finds popovers and dialogs in the document, not inside shadow roots.

- The component binds to its parent container when it mounts. Moving the host to a different container within one task (without a disconnect that outlives a microtask) keeps the old binding.
- Firefox's fallback reads right-to-left inline scroll progress as Motion reports it, so start and end drawers in RTL scrub their backdrop less precisely there.

## Tests

`sheet-view.test.ts` runs in both projects on all three engines. The touch tests need CDP (Chromium) and pass through elsewhere; mouse drags, the wheel and every close path run everywhere. A test stylesheet sizes the panels, so no author node carries a style attribute, and it binds a keyframe to `--sheet` to check the timeline (natively, or through the Firefox fallback).
