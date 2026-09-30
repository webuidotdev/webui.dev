---
title: Carousel
description: A hero of full-width slides that rotates on its own, with a pause button, arrows over the slides and markers that fill over each interval.
---

A hero that rotates through a few featured stories. People can pause it, step with the arrows, jump with the markers or just swipe, and it stops by itself while someone is reading.

::demo{pattern="carousel" height="520" align="start"}
::

## Built from

- [`<scroll-carousel>`](/elements/scroll-carousel): the row of slides is a native scroll-snap container. The element tracks the slide it rests on, rotates it with `autoplay="6s"` and `loop`, and keeps the buttons' ARIA in sync.
- Invoker commands: the pause button (`--toggle-autoplay`), the arrows (`--prev`, `--next`) and the markers (`--go` with `data-index`) are plain buttons with `commandfor`. The skin draws each by its command.
- `:has()` and `:state(playing)`: the current marker fills over the interval, and pauses whenever the carousel does. A mask reveals the pill, so the skin's colors stay in charge.
- Relative colors: each slide's art, its light text and its button derive from the accent color, so any theme gets matching art and the text stays light on it.

## The code

The HTML and CSS are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add carousel
```

Keep `--carousel-autoplay` equal to the `autoplay` attribute, so the markers fill in step with the slides:

```html
<scroll-carousel id="carousel-featured" autoplay="8s" loop>…</scroll-carousel>
```

```css
.carousel { --carousel-autoplay: 8s; }
```

## Variants

- **Without autoplay.** Remove `autoplay`, `loop` and the pause button. The markers stay solid and the arrows disable themselves at the ends.
- **Peeking cards.** Set `--slide-size: min(80%, 22rem)` and `--scroll-carousel-inset-override: var(--space-5)` on the carousel: the next slide peeks past the edge. Move the arrows into a header above the row, and drop autoplay.
- **Centered.** Add `snap-align="center"` with a `--slide-size` under 100%, and `data-effect="scale"` for the skin's shrink-and-dim effect as slides leave the middle.
- **Photos.** Slides can be `<figure>` elements with an `<img>`: the skin fills the slide with the photo and keeps its caption under it.

## Accessibility

- The pause button comes first, before the slides, so keyboard and screen reader users reach it before anything moves (WCAG 2.2.2). It is a toggle button named "Autoplay", pressed while autoplay is on; the icon changes with it.
- Rotation pauses while the pointer is over the slides or the arrows, in a background tab and while the carousel is off screen. Once keyboard focus moves into the slides or onto the arrows and markers, it stops until someone presses the pause button again, as the APG carousel does. Under reduced motion it starts stopped.
- The carousel is a region named by the hidden "Featured" heading, and each slide is a `<div>` group named by its own heading. While it rotates it is `aria-live="off"`; stopped, moving with a button announces the new slide.
- Focus rings stay visible over the art: the arrows and the pause button get a halo of their own surface around the ring, and the slide buttons a light ring with a dark halo, in every theme. The slide text is always light on the art, whatever the accent.
- The arrows get `aria-disabled` at the ends (never with `loop`), and the current marker `aria-current`. Markers are named with the slides' titles and grouped as "Choose a slide".
- On touch screens the arrows hide: people swipe, and the markers are the single-tap alternative (WCAG 2.5.7), with 44px-tall hit areas. Resting markers are drawn at half strength, about 3:1 against the page, and stronger with higher contrast.
- Text sits on a scrim at the bottom of each slide, and the slide's padding keeps it clear of the arrows.

## Motion

- Slides scroll natively; pressing an arrow or a marker scrolls smoothly, the keyboard jumps instantly, and a mouse drag glides to the nearest slide on DESIGN.md's default spring. Grabbing the slides while they move stops them under the pointer.
- Going around the end doesn't rewind past every slide: the slides fade out for 150 ms, the row jumps to the first slide, and they fade back in over 200 ms.
- The current marker stretches into a pill over 250 ms on `--ease-in-out`, then fills linearly over the interval.
- Under reduced motion, arrows and markers jump instead of scrolling, the wrap keeps its fade, and autoplay starts stopped. If someone starts it, the markers still fill.

## Platform

::tiers{pattern="carousel"}
::

Without invoker commands (Safari before 26.2, Firefox before 144), load `webui.dev/polyfills`. Everything else works in current browsers.

## Learned from

The pause-first order and the slide semantics come from the WAI-ARIA Authoring Practices carousel example. The filling markers are borrowed from story viewers in social apps.
