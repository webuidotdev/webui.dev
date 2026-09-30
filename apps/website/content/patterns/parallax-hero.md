---
title: Parallax hero
description: A full-screen opening scene whose layers drift at different speeds as you scroll past it, while the headline fades and lifts away.
---

An opening screen drawn in layers: sky, sun and three ridges. While the hero sits at the top of the page nothing moves. As you scroll past it, the far layers drift down against the scroll and the near ones hardly move, so the valley seems to have depth. Each line of the headline fades and lifts as it crosses the top of the screen.

::demo{pattern="parallax-hero" device="phone" padding="0"}
::

## Built from

- [`<scroll-scene range="exit">`](/elements/scroll-scene): the hero is the scene. Its `--scene` timeline, limited to `exit`, runs from the moment the hero starts to leave the screen to the moment it's gone.
- Plain `@keyframes` on that timeline, one per layer, with a different drift each. Every drift is a share of the screen's height (`svh`), so the depth order holds whatever the size of each layer.
- `view()` timelines for the headline block: each line fades on its own way off the screen.
- `clip-path` shapes for the ridges and relative colors from the accent, so the drawing follows the theme.
- A scheme island, `data-color-scheme="dark"`: the scenery is dusk in either scheme, and the text sits on it.

## The code

The HTML and CSS are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add parallax-hero
```

Each layer is an ordinary animation on the scene's timeline:

```css
.parallax-hero-far {
  --parallax-hero-drift: calc(var(--parallax-hero-depth) * 0.6); /* 0.6 × 36svh */
  animation: parallax-hero-drift linear both;
  animation-timeline: --scene;
  animation-range: exit;
}

@keyframes parallax-hero-drift {
  to { translate: 0 var(--parallax-hero-drift); }
}
```

In Chromium and Safari the layers move on the compositor. In Firefox, where scroll-driven animations aren't available yet, the element pauses the same animations and sets their time from the scroll position on every frame. The headline's lines repeat their timeline and range in `--animation-timeline` and `--animation-range`, because `animation-timeline` and `animation-range` don't parse there.

## Variants

- **Photographs.** Cut a photo into a background and a foreground (a subject on a transparent PNG), or drift a single photo on its own. Keep each layer larger than the hero by its drift, so an edge never shows.
- **Mid-page.** Drop `range="exit"` and use the whole `cover` range, with keyframes that go from minus the drift to plus the drift, and make each layer taller by the drift on both sides.
- **Stronger or calmer.** `--parallax-hero-depth` sets how far the farthest layers drift (`36svh`, about a third of the screen); nearer layers take a share of it.

## Accessibility

- The drawing is `aria-hidden`: it's decoration, and the headline carries the meaning. With a photo, give the one image that matters an `alt` and hide the rest.
- The headline is the page's `<h1>` and the action is a real link, reachable before any scrolling.
- Nothing hides content from assistive technology. Each line of the headline block fades only while it crosses the top edge of the screen, so the lede and the link are fully opaque, and readable, for as long as they are fully on screen.
- The scheme island keeps the text and its background in one scheme, so contrast holds whatever the page's scheme is.

## Motion

- Everything here is `linear`. The layers follow the finger exactly, and the headline's exit follows each line leaving the screen: an eased exit would wash the text out while it's still in view.
- Only `translate` and `opacity` change, which the compositor handles in the engines with scroll-driven animations.
- Under reduced motion the layers stay still and the headline only fades. Parallax is the effect most likely to make people feel sick, so the drift stays small and the text never moves against the background.

## Platform

::tiers{pattern="parallax-hero"}
::

## Learned from

Layered landscapes that drift at different speeds come from the parallax openings of long-form web stories and travel sites, and from the depth effect of phone home screens.
