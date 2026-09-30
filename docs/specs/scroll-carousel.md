# `<scroll-carousel>` — scroll-snap carousel

Wave 1 · pattern B · flagship ★. Plan §6.8.

## Anatomy
```html
<scroll-carousel id="gallery" aria-label="Featured" autoplay="6s">
  <figure>…</figure>            <!-- slides: element children -->
  <figure>…</figure>
</scroll-carousel>
<button commandfor="gallery" command="--prev" aria-label="Previous slide">‹</button>
<button commandfor="gallery" command="--next" aria-label="Next slide">›</button>
<nav aria-label="Slides">
  <button commandfor="gallery" command="--go" data-index="0">1</button> …
</nav>
```
- The host is the snap scroller. Slide layout belongs to the author and the skin, so mechanics set only:
  - `overflow-x: auto; scroll-snap-type: x mandatory; overscroll-behavior-x: contain`;
  - `scrollbar-width: none`, only while controls exist (via a state);
  - slides get `scroll-snap-align: start` through `::slotted(*)`.
  - Default slide layout lives in the skin (`grid-auto-flow: column; grid-auto-columns: 100%` or peeking cards via `--slide-size`).

## Behavior
- **Active slide:** `useSnapEngine` → `index` property + `slidechange` event (`detail: { index, previous }`).
  - Active slides get `data-active`. Content is never hidden from assistive technology, because it stays scrollable.
  - Slides get `role=group`, `aria-roledescription="slide"` and a "n of N" label (localized).
- **Host semantics:** `role=region` + `aria-roledescription="carousel"` via ElementInternals, and a name from `aria-label`.
- **Controls:** any buttons with `commandfor` + `--prev`/`--next`/`--go` (`data-index`).
  - The element sets `aria-disabled` on prev/next at the edges and `aria-current` on marker buttons.
  - **Edges come from geometry, not sentinels.** Shadow sentinels would be in-flow children of the host, and the host's slide layout (grid or flex) would turn them into tracks. The element reads `scrollLeft` and `scrollWidth` on `scroll` (once a frame), `scrollend` and resize instead, right-to-left offsets included.
  - `loop` (Boolean): next from the last slide goes to the first (instant jump under reduced motion; no DOM cloning).
- **Keyboard:** when the host has focus (`tabindex=0` if no focusable slide content), ←/→ move by one slide (RTL aware), Home/End.
- **Autoplay (WCAG 2.2.2):**
  - `autoplay="6s"`, and a `--toggle-autoplay` command for a pause/play button, which must come first in the recipes;
  - pauses on hover, focus-within, hidden page and reduced motion (off entirely under reduced motion);
  - `aria-live="off"` while rotating, `polite` otherwise.
- **Mouse drag** (desktop): `usePointerDrag` scrolls with momentum release (project velocity), then snaps. Touch and trackpad are native.
- **Slide effects:** the named view timelines are the author's CSS. The skin provides an optional scale/opacity effect under `@supports (animation-timeline: view())`, with `useScrollScrub` as the fallback.
- **CSS Soon mode:** the `native-controls` attribute adds `::scroll-button`/`::scroll-marker` styles in the skin (Chrome 135+). The element then skips its own control wiring where the pseudo-elements exist.

## API
- **Attributes/props:** `index` (Number, reflect false), `loop`, `autoplay` (duration string), `snap-align` (`start` | `center`), `native-controls`. Not `align`: Chromium maps an `align` attribute on any element to `text-align`, so the carousel's text would center.
- **Events:** `slidechange`.
- **Commands:** `--prev`, `--next`, `--go`, `--toggle-autoplay`.
- **States:** `at-start`, `at-end`, `dragging`, `playing`, `overflow`.
- **Timeline:** `--carousel` (scroll-timeline, x).

## Platform
- Features: `scroll-snap` ✅, `scrollend` 🆕, `scrollsnapchange` 🔮, `scroll-driven-animations` 🧩, `scroll-markers` 🔮, `invoker-commands` 🆕.
- Guides: carousel-snap-highlights, carousel-slide-effects, scroll-snap-state-sync, scroll-snap-realtime-feedback.

## Tests
- Next/prev commands and edge `aria-disabled`.
- `--go`, `slidechange` and `aria-current`.
- Keyboard.
- Autoplay pauses on hover/focus and under reduced motion.
- Mouse drag snaps.
- `loop`.
- RTL.
- axe passes.

## Docs demos
Hero carousel with autoplay + pause, peeking cards, product gallery with thumbnails as markers, full-bleed on phones, RTL, native-controls (Soon).

## Patterns
`carousel`.
