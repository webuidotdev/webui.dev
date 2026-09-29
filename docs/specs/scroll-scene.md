# `<scroll-scene>` — scroll-driven effects that work everywhere

Wave 3 · pattern B. Plan §6.8 (Scene).

## Anatomy
```html
<scroll-scene range="entry" once>
  <img class="reveal" src="…" alt="…">
</scroll-scene>
<style>
  @keyframes rise { from { opacity: 0; translate: 0 2rem } }
  scroll-scene .reveal { animation: rise linear both; animation-timeline: --scene; animation-range: entry 0% cover 30%; }
</style>
```
- The host publishes a named **view timeline**: `view-timeline-name: --scene` on the host, axis via the `axis` attribute (`block` default). Authors bind their own `@keyframes` to it. The contract says timelines, never per-frame variables.

## Behavior
- **Native path:** when `CSS.supports('animation-timeline: view()')`, the element only manages states.
- **Fallback path** (Firefox): `useScrollScrub` pauses the element's descendants' CSS animations whose timeline is `--scene` or `view()` (read from computed `animation-timeline`), and scrubs their `currentTime` from Motion `scroll()` progress (the target = host, the range mapped from the `range` attribute).
- **States:**
  - `inview` (IntersectionObserver), with the `inviewchange` event (`detail: { inView }`);
  - `entered` (sticky once `once` is set);
  - `before` / `after` for sections.
- **Reduced motion:** the skin/recipes set `animation: none` under `reduce`. The element also exposes `:state(reduced)`.
- **Scroll source:** the optional `source` attribute (a selector for the scroll container) when not the nearest scroller. The optional `progress-var` attribute enables the `--scene-progress` custom property (`@property`, `inherits: false`) for effects keyframes can't express. It is off by default and documented as costlier.

## API
- **Attributes:** `axis`, `range` (`entry` | `exit` | `cover` | `contain`, or an explicit range), `once`, `source`, `progress-var`.
- **Events:** `inviewchange`.
- **States:** `inview`, `entered`, `reduced`.
- **Timeline:** `--scene`.

## Tests
- Native path states.
- Fallback scrubbing (force the fallback): animations pause and scrub with scroll progress.
- `once`.
- `inviewchange`.
- Reduced motion.
- axe (no semantics).

## Docs demos
Reveal on scroll, parallax hero, reading progress bar (with scroll-area's `--scroll`), sticky storytelling section, image clip-path reveal (from Emil's recipes).

## Patterns
`scroll-reveal`, `parallax-hero`, `reading-progress`.
