# scroll-carousel

Maintainer notes: anatomy and decisions. User docs live in `apps/website/content/elements/scroll-carousel.md`; the behavior spec is `docs/specs/scroll-carousel.md`.

- **APG pattern:** [Carousel](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/) (basic carousel with slide pickers)
- **Headless pattern:** B, enhance native children (docs/plan.md §3.2)
- **Status:** experimental

## Anatomy

```html
<button commandfor="gallery" command="--toggle-autoplay" aria-label="Autoplay">…</button>  <!-- first, before the slides (WCAG 2.2.2) -->
<scroll-carousel id="gallery" aria-label="Featured" autoplay="6s" loop>  <!-- the host is the snap scroller -->
  <figure>…</figure>                                         <!-- every element child is a slide -->
  <figure>…</figure>
</scroll-carousel>
<button commandfor="gallery" command="--prev" aria-label="Previous slide">…</button>
<button commandfor="gallery" command="--next" aria-label="Next slide">…</button>
<div role="group" aria-label="Slides">
  <button commandfor="gallery" command="--go" data-index="0">Autumn collection</button>
</div>
```

## Files

- `ScrollCarousel.ce.vue`: the behavior (renderless).
- `shared.ts`: module-level helpers shared by every instance: localized strings, slide semantics and one MutationObserver per root that finds invokers. The attribute bookkeeping (`fill`/`unfill`/`authored`), input modality, `stopScroll` and the spring come from `@ui/core`.
- `effects.ts`: the slide-effect fallback, loaded lazily only where scroll-driven animations are missing and a slide has a CSS animation (it pulls in Motion through `useScrollScrub`).

## Decisions

- **`snap-align`, not `align`.** The spec names the attribute `align`, but Chromium maps an `align` attribute on *any* element to `text-align` (checked: `<foo-bar align="center">` computes `text-align: center`), so the carousel's text would center. The prop is `snapAlign`, attribute `snap-align`.
- **Edges come from geometry, not sentinels.** `useScrollState` sentinels in the shadow root are in-flow children of the host, and the host's slide layout (grid or flex) would turn them into tracks. `measure()` reads `scrollLeft`/`scrollWidth` on `scroll` (once a frame), `scrollend` and resize instead, and handles negative right-to-left offsets.
- **Nothing fires mid-scroll.** `index` and `slidechange` change only when the scroller rests (`useSnapEngine`), and never while a mouse drag or its release is in flight. Repeated `--next` presses count from the slide already on its way (`target`).
- **Slide semantics only on containers.** `slideSemantics()` gives role group, the "slide" role description and the "n of N" name only to `div`, `span`, `section` and captionless `figure` slides (generic roles, where ARIA in HTML allows group). A link, button, image, article or captioned figure slide keeps its role and name (a link card would otherwise become a group named "1 of 6"), and an author role other than group gets no role description. Development builds warn once per tag. Every slide still gets `data-active`.
- **Writes on author nodes (§1.1):** `role="group"`, `aria-roledescription` and an "n of N" `aria-label` on container slides, only where the author wrote none (`fill`/`unfill` remember what the element wrote and never touch author values); `data-active` on the active slide; `aria-controls` on every control it manages (an `id` on the host when it has none), `aria-disabled` on prev/next, `aria-current` on markers and `aria-pressed` on the autoplay button; `tabindex="0"` on the host only when no slide content is focusable (a scrollable region must be reachable). Everything is released on disconnect.
- **Host semantics** go through ElementInternals: `role=region`, `ariaRoleDescription` ("carousel", localized) and `ariaLive` (`off` while rotating, `polite` otherwise). The author names the host.
- **Prev/next at the edges** get `aria-disabled`, never `disabled`, so focus stays on them. Without overflow both are disabled. With `loop` they never are.
- **Loop** wraps without cloning slides. The wrap is not a scroll: rewinding would stream every slide past, backwards, as "next" is pressed. The host fades out (150 ms, `--ease-out`, WAAPI), jumps, and fades back in (200 ms), also under reduced motion, where an opacity crossfade is the gentler alternative (DESIGN.md). Keyboard wraps jump. A command during the fade-out completes the jump first, so "next, next" at the end lands on the second slide; a press, wheel or touch cancels the wrap.
- **Keyboard steps don't animate** (DESIGN.md: no animation for keyboard-initiated actions). Arrow keys on the host and command buttons pressed from the keyboard (tracked by the last input modality) jump instantly; pointer presses scroll smoothly.
- **Autoplay (WCAG 2.2.2):** the interval is a CSS time (`6s`, `6000ms`; a bare number is ms; an empty attribute is 6 s). It pauses on hover (the host and the navigation buttons, since arrows usually sit over the slides), a hidden page, an off-screen carousel, a drag and a scroll in progress; a hover pause resumes with the time that was left. Keyboard focus (`:focus-visible`) in the carousel or on its navigation stops it for good, as the APG carousel requires: `aria-pressed` turns false and only `--toggle-autoplay` restarts it. A mouse click that focuses a link is not keyboard focus, and hover already pauses the carousel under the pointer. Under reduced motion autoplay starts stopped; the pause button can still start it, which is the person's explicit choice. A development warning fires when autoplay has no `--toggle-autoplay` button.
- **Mouse drag:** `usePointerDrag` with `scroll: host` (mouse only; touch and trackpads scroll natively), `:state(dragging)` turns snapping off in mechanics CSS. The release glides on DESIGN.md's default spring (0.4 s perceptual, no bounce; `settleSpring` from `@ui/core`) that starts at the pointer velocity, to the slide nearest the projected position; a flick moves at least one slide; `scroll-snap-stop: always` limits a throw to one slide. A new press grabs a release in flight, and a mouse press also grabs a programmatic smooth scroll in flight (a command, autoplay, `index`): snapping goes off, the scroll is stopped (`stopScroll`: a 1px nudge and back, because Firefox ignores an instant scroll to the current position), and if no drag follows the row glides to the nearest slide. The drag counts from where the row is when it locks, not from the press (`onStart`/`onMove` re-anchor it), since Chromium's compositor stops a scroll a frame or two late. Rest positions come from layout (the engine's `measure: 'layout'`, `offsetLeft`), not from painted rects, which a slide effect scales. Under reduced motion the release keeps its glide, starting at zero velocity. Mouse drags past the ends have no rubber-band yet (touch and trackpads get the native one). Presses on form fields, `[draggable]` and media controls never start a drag.
- **`index` reads back what it resolves to.** An out-of-range value reads back clamped, even when the carousel doesn't move, and a move someone stopped (a press, a wheel) leaves `index` on the slide it came to rest on.
- **Controls are scoped by `aria-controls`.** `--prev`, `--next` and `--go` are verbs other elements share, so the skin styles only buttons that carry `aria-controls`, which the carousel writes on the controls it manages. Markup that writes it itself is styled before the carousel activates.
- **Native controls:** with `native-controls` where `::scroll-button()` is supported, the skin draws the controls and the element leaves invokers alone (no ARIA writes, no `controls` bookkeeping for them). Commands still work.
- **Slide effects** are the author's CSS animations bound to `view(inline)`. Where scroll-driven animations are missing (Firefox), the component primes them synchronously (so nothing flashes) and then scrubs them from Motion `scroll()` through `useScrollScrub`. Both claim the animations for the carousel (`claimScrub`), so a `scroll-scene` inside a slide never fights over one. Time-based animations inside slides (spinners) are left alone.
- **Moves:** a carousel removed and re-inserted in one task keeps its behavior but the browser resets its scroll; the root observer restores the slide before the next frame.
- **Activation** is `idle`, not `visible`: until it mounts, a carousel has no slide roles or labels and, with no focusable content, no tab stop. One below the fold would stay unlabeled for screen readers and, in WebKit (where scrollers aren't focusable), unreachable by Tab. Commands sent earlier are queued and replayed.
- **Timeline:** `--carousel` is declared in `documentMechanics` (document scope), because WebKit doesn't resolve a timeline name declared in a shadow `:host` rule for light-DOM `animation-timeline`.
