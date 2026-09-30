---
title: Scroll reveal
description: A feature section whose heading, cards and picture rise into place as they reach the screen, following the scroll exactly, and stay once they have.
---

A feature section that arrives as you scroll to it. The heading rises into place, the cards follow, a beat apart when they sit three across, and the picture's frame wipes open while the picture settles from a slight zoom. Every effect follows the scroll exactly, so a slow scroll reveals slowly, and each block stays revealed once it has arrived.

::demo{pattern="scroll-reveal" device="phone" padding="0"}
::

## Built from

- [`<scroll-scene once>`](/elements/scroll-scene) around each block, so each one reveals as it arrives. `once` holds it revealed when its range completes.
- Plain `@keyframes` on the scene's `--scene` timeline, limited to its `range` with `animation-range: var(--scene-range)`.
- `clip-path` for the picture's wipe, and `scale` for its settle.

## The code

The HTML and CSS are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add scroll-reveal
```

Each card is a scene; the card inside it rises on the scene's timeline:

```html
<scroll-scene range="entry 0% cover 50%" once>
  <article class="scroll-reveal-card">…</article>
</scroll-scene>
```

```css
.scroll-reveal-card {
  animation: scroll-reveal-rise var(--ease-out) both;
  animation-timeline: --scene;
  animation-range: var(--scene-range);
}

@keyframes scroll-reveal-rise {
  from { opacity: 0; translate: 0 var(--scroll-reveal-distance); }
}
```

Three across, each column narrows its range inside the scene's (`entry 10% cover 40%` for the second, `entry 20% cover 50%` for the third), so the columns arrive a beat apart. With `once`, each card holds the moment its own range ends, so no column is frozen part-way. Each column repeats its range in `--animation-range` for Firefox, where `animation-range` doesn't parse and the element scrubs the same animations.

## Variants

- **Triggered instead of scrubbed.** For a reveal that plays on its own the moment the block arrives, give the scene an early range, `range="entry 0% entry 10%" once`, and hide the card only while the scene is still below the screen: `scroll-scene:defined:state(before):not(:state(entered)) .card { opacity: 0; translate: 0 1.5rem; }`, with `transition: opacity 400ms var(--ease-out), translate 400ms var(--ease-out)` on the card. The card starts moving as soon as the scene's edge appears, cards already on screen when the page opens never hide, and nothing waits for a range end the page might not reach. Add `transition-delay: calc((sibling-index() - 1) * var(--stagger-step))` for a stagger where `sibling-index()` is supported. `:defined` keeps content visible if the script never loads.
- **Use the skin's effects.** `data-scene="rise"` on the card and `data-scene="clip"` on the picture give the same result without any keyframes of your own.
- **Every time, not once.** Drop `once`, and blocks go back as you scroll up past them.

## Accessibility

- Content is never hidden waiting for script. Before the element loads, and in browsers without scroll-driven animations until it does, every block rests revealed.
- A transparent card is still read by screen readers and still reachable by Tab. Focus scrolls it into view, which reveals it.
- The picture is an `<svg role="img">` with a title; with a photograph, use an `<img>` with `alt`. The caption is a `<figcaption>`.
- Don't reveal what people need to read first: the section heading reveals quickly (its range ends at `cover 40%`), and nothing here is a form or an error.

## Motion

- Entrances ease out (`--ease-out`), so most of the change lands while the block is still low on the screen and it's settled by the time you'd read it.
- They rise by `--space-6`, never from nothing: a short distance and opacity together.
- Only `opacity`, `translate`, `scale` and `clip-path` change.
- Under reduced motion every effect becomes a fade over the same range, and the picture doesn't zoom.

## Platform

::tiers{pattern="scroll-reveal"}
::

## Learned from

Content that rises into place as it reaches the screen comes from product landing pages; the frame that wipes open while the picture settles is a common reveal in editorial layouts and portfolio sites.
