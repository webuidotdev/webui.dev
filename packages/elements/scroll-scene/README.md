# scroll-scene

Maintainer notes: anatomy and decisions. User docs live in `apps/website/content/elements/scroll-scene.md`; the behavior spec is `docs/specs/scroll-scene.md`.

- **APG pattern:** none. A scene is presentation: no role, no focus, no keyboard of its own.
- **Headless pattern:** B, enhance native children (docs/plan.md §3.2)
- **Status:** experimental

## Anatomy

```html
<scroll-scene range="entry 0% cover 40%" once>   <!-- the subject of the --scene view timeline -->
  <img class="reveal" src="…" alt="…">            <!-- yours: any content, any CSS -->
</scroll-scene>
```

```css
@keyframes rise { from { opacity: 0; translate: 0 2rem; } }
@media (prefers-reduced-motion: no-preference) {
  .reveal { animation: rise linear both; animation-timeline: --scene; animation-range: var(--scene-range); }
}
```

The shadow root holds only the default slot. The skin adds ready-made effects (`data-scene="rise|fade|scale|clip|parallax|progress"`).

## Files

| File | What |
|---|---|
| `schema.ts` | props, events, states, the document mechanics that name `--scene` and set `--scene-range` for keyword ranges |
| `ScrollScene.ce.vue` | states, `inviewchange`, `once`, `source`, the progress variable, and when to scrub |
| `scrub.ts` | the fallback: which animations belong to the scene, and their `currentTime` from its progress |

The view-progress maths (range parsing, named ranges, scrollport measuring with RTL and `scroll-padding` insets) is `viewProgress` and its helpers in `@ui/core` (`controllers/view-progress.ts`), which `useScrollScrub` uses for its `range` option too.

## Decisions

- **Timelines, not variables.** `view-timeline-name: --scene` and the axis are declared by document-scoped rules (`documentMechanics`), because a timeline named in a shadow `:host` rule isn't visible to light-DOM animations. Nothing is written per frame, except the `currentTime` of paused animations in the fallback.
- **One geometry for states and fallback.** The core view-progress module computes view progress the way the spec defines it (cover, contain, entry, exit and the crossing ranges, both for subjects smaller and larger than the scrollport; `scroll-padding` as the default `view-timeline-inset: auto`; right to left on horizontal axes). The tests check it against native timelines in Chromium and WebKit, including under `scroll-padding`.
- **No Motion in the fallback.** The spec names `useScrollScrub` and Motion's `scroll()`, but neither can map a named range whose bounds depend on the subject's size (contain, entry, exit flip when the subject is taller than the scrollport), and Motion's view offsets need a positioned container. The scene already measures its progress for its states, so the fallback reuses that measure: no extra chunk to download in Firefox, and states and animations can't disagree. `useScrollScrub` now takes a `range` (on the same maths, without Motion), but the scene's fallback also needs per-animation ranges and `view()` subjects, `once` holds and the timeline takeover for `source`, so it keeps its own scrubber.
- **Which animations the fallback scrubs.** CSS animations of the scene and its descendants (a nested scene keeps its own) whose timeline is `--scene` or `view(…)`, read from `animation-timeline` where it parses or from `--animation-timeline` where it doesn't (the convention `scroll-area` uses), plus animations that name no timeline and have no duration, which is what a scroll-driven animation looks like on the document timeline. Animations with a duration, or bound to another timeline (`--scroll`), are left alone. A `view()` animation follows its own element's progress.
- **Ranges in the fallback.** `--animation-range` on the animated element, else a parsed `animation-range`, else the scene's `range`. Effects written with `animation-range: var(--scene-range)` match in every engine without repeating anything. `--animation-range` inherits like any custom property: descendants that animate on another range set their own, or reset it with `initial`.
- **Skin ranges.** Entrances (rise, fade, scale, clip) run on `--scroll-scene-reveal-range` (`entry 0% cover 40%`) unless the scene sets `range`, so a plain `<scroll-scene>` settles while the content is low on the screen instead of at `cover 100%`, when it has left. Scroll-linked exits and drift stay linear; entrances ease out.
- **`range` drives the states.** `before` (the range hasn't started), `after` (it has completed), `entered` (it completed once; cleared when the scene is before its range again, unless `once`). `inview` is any part of the scene inside its scrollport (after insets) and on screen: a second IntersectionObserver, with the viewport as root, sees a scroller that is itself scrolled away. It is set from that observer, so it arrives a frame after mount, after listeners added right after `define`.
- **States survive jumps.** Out of view, the scroll listener stays on with a cheap check: the scene's position is the last measure plus the scroll offset, no layout read, and a crossing to the other side of the range triggers a real measure. `scrollend` measures again, for layout that moved meanwhile. End, Home, links and dragged scrollbars that skip over a scene leave it `after` or `before`, like native timelines.
- **`once` holds each animation at its own end.** Every scroll-bound animation in the scene is held from the moment its own progress reaches 1, so one with a longer range than the scene's (parallax on `cover`) isn't frozen part-way. Natively (checked in an animation frame, when timelines have their time) with `pause()` and `currentTime = endTime`; in the fallback by no longer scrubbing it. An animation that starts after the scene's range completed (a re-render, new content, a reduced-motion swap) starts at its end. A MutationObserver catches native animations created before their range, which send no `animationstart`. Removing `once` lets them follow the scroll again.
- **Measured from layout.** Positions come from the `offsetTop`/`offsetLeft` chain, not `getBoundingClientRect()`, so transforms are ignored, as native view timelines ignore them: an effect that moves its own subject (a `view()` reveal that translates) doesn't feed back into its progress. SVG subjects, with no offset chain, fall back to the rendered box.
- **`<body>` as a scroller.** When `<html>` sets its own overflow, `<body>`'s doesn't move to the viewport and body is a scroll container of its own (the app-shell layout). The scene follows it, as native timelines do, and `source="body"` names it.
- **`source`.** A selector matched against the scene's flat-tree ancestors. Native view timelines always follow the nearest scroll container, so when `source` names another one the element takes the scene's animations over (`animation.timeline = document.timeline`) and scrubs them in every engine. Removing `source` gives them back their timeline and duration and plays them.
- **`progress-var`.** `--scene-progress` is registered from script (`CSS.registerProperty`, `inherits: false`: `@property` in an adopted sheet doesn't register inside shadow roots) and animated on the host by a keyframes rule on `--scene`, so the fallback scrubs it like any other animation. It restyles the host every frame, so it is opt-in.
- **Listening.** An IntersectionObserver (root: the scroll container, or the document for the viewport) decides between a full read and the cheap check on each scroll, so scenes far away cost a subtraction. Updates run in the scroll event, which fires once per frame before animation frames, so states and scrubbed animations land in the frame the scroll does. A ResizeObserver covers size changes without a scroll.
- **Writes on author nodes:** none. The host gets states and `--scene-range` in its own `:host` rule; author animations get Web Animations state (pause, current time, timing) in the fallback and with `once`.
- **Reduced motion.** `:state(reduced)` mirrors the media query. The skin swaps movement for fades under `reduce`; the element never removes animations on its own.
- **Without JS.** The skin's `:not(:defined)` rules declare the same timeline and keyword ranges, so native effects run before the element upgrades; without scroll-driven animations the effects rest at their end and content stays visible.

## Known limits

- Vertical writing modes aren't supported (like the rest of the scroll family): `axis="block"` is treated as vertical.
- The fallback reads `scroll-padding` insets, not an explicit `view-timeline-inset` (which doesn't parse there).
- Where two elements scrub the same zero-duration animation (a scene inside a `scroll-carousel` slide), the first one to claim it (`claimScrub` in `@ui/core`) scrubs it; the other leaves it alone until it is released.
