# `<sheet-view>` — draggable sheet (bottom sheet, drawer, detached, page sheet, stacked)

Wave 1 · pattern C (enhance the native container) · flagship ★. Plan §6.1 is authoritative; this file adds implementation detail.

## Anatomy
```html
<button commandfor="share" command="show-modal">Share</button>
<dialog id="share" closedby="any" aria-labelledby="share-title">
  <sheet-view detents="medium large">
    <article class="sheet">                         <!-- the panel: exactly one element child, any markup -->
      <button data-part="handle" aria-label="Resize sheet"></button>
      <h2 id="share-title">Share</h2>
      …
      <button commandfor="share" command="close">Done</button>
    </article>
  </sheet-view>
</dialog>
```
- The container is the author's native `<dialog>` (modal, `show-modal`) or `<dialog popover="manual">` / `[popover]` (non-modal: `toggle-popover`). Native commands, modality, initial focus, labelling, Android back and `closedby` keep working.
- The host is the scroll-snap viewport. The shadow template is a `data-shield` layer (fixed, unpainted: it stops the wheel and touch over the dimmed page), then `part="track"` (a closed spacer + one detent marker per detent), then `<slot>`.
- **documentMechanics:** `:where(dialog, [popover]):has(> sheet-view)` becomes a transparent full-viewport layer: `inset: 0; inline-size: 100%; block-size: 100dvh; max-inline-size: none; max-block-size: none; margin: 0; padding: 0; border: 0; background: transparent; overflow: hidden`. `!important` is used only on those properties. The container's native `::backdrop` is the scrim: the behavior animates the container's registered, non-inheriting `--sheet-progress` (0 closed → 1 at the end of the travel) with `container.animate()` on a `ScrollTimeline` of the host, and `::backdrop` takes it with `--sheet-progress: inherit`.

## API
- **Attributes/props:** `side` (`bottom` default | `top` | `start` | `end`), `detents` (`content` | `medium large` | list of lengths/percentages, e.g. `40svh 90%`), `detent` (current detent name or index; reflects on change), `morph` (Boolean: enter out of the invoker via a view transition), `dismissible` (Boolean, default true: swiping past the lowest detent closes the container).
- **Events:** `detentchange` (`detail: { detent, index }`). The container's native `beforetoggle`/`toggle`/`cancel`/`close` stay as they are.
- **Commands** on the host: `--detent` (with `data-detent` on the source), `--expand`, `--collapse`.
- **States:** `open`, `dragging`, `snapped`, `covered` (a nested sheet is open above), `instant`, `side-bottom|top|start|end`.
- **Parts:** `track`. **Timeline:** `--sheet` (scroll-timeline on the host). **CSS vars:** `--detent-height`, `--keyboard-inset`, `--nested-count`, and `--sheet-progress` on the container for its `::backdrop`.

## Behavior
- **Opening.** On the container's `beforetoggle` (opening), set `:state(instant)`, then:
  1. put the scroll position at "closed" (0);
  2. after the container is shown (`toggle`), scroll to the first detent (smooth unless reduced motion).
  - The initial focus comes from the dialog. Put `autofocus` on the dialog itself, so it doesn't jump the scroll.
- **Snapping.** Detents are snap targets inside `track` (`scroll-snap-align: end` for the bottom side). Use `scroll-snap-type: y mandatory` (x for start/end sides) and `overscroll-behavior: none`.
  - `scroll-snap-stop: normal`, so a fast flick past the lowest detent dismisses.
  - The current detent comes from `useSnapEngine` (`scrollsnapchange`, falling back to IntersectionObserver/`scrollend`). Reaching the closed spacer closes the container: `requestClose()` for dialogs, `hidePopover()` for popovers.
- **Animated close.** The element intercepts the container's cancelable close paths and animates to 0 first:
  - the `command` event for `close`/`request-close` on the dialog (listen in the capture phase on the container and `preventDefault`);
  - `cancel` (Esc);
  - `method=dialog` form submits (preserve `returnValue`).
  - A direct `dialog.close()` from app code closes instantly. Chromium makes a repeated `cancel` non-cancelable, so Esc is also handled on keydown.
- **Outside tap.** The backdrop of a full-viewport container is never hit, so hit-test the panel. A tap outside the panel acts like `closedby="any"` when the container allows light dismiss.
- **Mouse drag.** On the panel or handle, `usePointerDrag` writes `scrollTop`.
  - On release: velocity above 0.11 px/ms commits to the next or previous detent (or dismisses); otherwise it snaps to the nearest.
  - Rubber-banding past the top detent. Extra touches are ignored.
- **Handle.** The `[data-part=handle]` button steps through detents on click and ↑/↓. It has `aria-label` and an `aria-valuetext`-like announcement of the detent via the live region (the WCAG 2.5.7 alternative to dragging).
- **Keyboard inset.** `useKeyboardInset` sets `--keyboard-inset`, and detents are recomputed while the keyboard is open.
- **Nesting.** Opening a sheet inside another sheet's panel gives the parent `:state(covered)` and `--nested-count`. The skin indents and dims the parent.
- **Inner scrolling.** Content scrollers inside the panel scroll first. At `scrollTop: 0` a downward swipe chains to the sheet. Document that inner scrollers must not set `overscroll-behavior: contain`.
- **Effects.** Backdrop opacity is `var(--sheet-progress)` on the container's `::backdrop`; the parent/page indent are keyframes bound to the `--sheet` timeline. The skin sets `timeline-scope: --sheet` on `body`. Firefox before 159 falls back to `useScrollScrub`.

## Motion
- Enter: 500 ms `--ease-drawer`; exit faster.
- Springs `{ duration: 0.5, bounce: 0.2 }` only for mouse-drag release.
- Under reduced motion: no smooth scroll and no indent; the sheet still follows the finger.

## Platform
- Features: `dialog` ✅, `popover` 🆕, `scroll-snap` ✅, `scrollend` 🆕, `scrollsnapchange` 🔮 (IO fallback), `scroll-driven-animations` 🧩 (scrub fallback), `dialog-closedby` 🧩 (polyfill), `virtual-keyboard` 🔮 (visualViewport fallback), `view-transitions` 🆕 (morph).
- Guides: navigation-drawer, stack-drill-down, swipe-to-remove, animate-to-from-top-layer, declarative-dialog-popover-control.

## Skin
- Panel: radius `--sheet-radius` (top corners, `--radius-conditional` on phones), material surface, `--shadow-3`, safe-area padding, a grabber style for the handle.
- Backdrop: the container's `::backdrop`, `--color-bg-overlay` at `opacity: var(--sheet-progress)`.
- Side variants.
- `floating` variant via `data-variant="floating"` on the panel: detached with margins and full radius.
- Nested indent: parent `scale(0.94)` + translateY + dimming.
- `:not(:defined)` placeholder.

## Tests
- Opens via `command="show-modal"` (a real button click) and snaps to the first detent.
- `--detent`/`--expand`/`--collapse` commands.
- `detentchange` fires once per change.
- Esc animates, then closes; a close command animates, then closes; a `method=dialog` submit keeps `returnValue`.
- Dragging with the mouse (steps) past the lowest detent closes it; a small drag snaps back.
- The handle keyboard alternative works.
- The non-modal popover container works.
- The nested sheet sets `covered` on the parent.
- Reduced motion takes the instant paths.
- axe passes; there is no inline style on author nodes.

## Docs demos
Bottom sheet (medium/large), content-height sheet, side drawer (`side="start"`), floating sheet, page sheet (centered on desktop, sheet on phone), stacked sheets, non-modal persistent sheet (a Maps-style peek), sheet with a form and the keyboard, morph from button.

## Patterns
`sheet`, `sheet-stack`, `drawer`, `floating-sheet`, `page-sheet`.
