---
title: Reading progress
description: A slim bar that stays at the top of an article and fills as you read, with the share you've read beside the title.
---

A bar that stays at the top while you read, with the article's title on one side and how much you've read on the other. The line at its edge fills from the moment the article's top reaches the top of the screen to the moment its end reaches the bottom: the reading itself, not the page around it.

::demo{pattern="reading-progress" device="phone" padding="0"}
::

## Built from

- [`<scroll-scene range="contain">`](/elements/scroll-scene) around the article. For anything taller than the screen, `contain` runs exactly while the article covers the screen.
- A scale animation on the scene's `--scene` timeline for the line.
- `progress-var`, which publishes the same progress as `--scene-progress`, and a CSS counter for the percentage.
- `position: sticky` for the bar, inside the scene, so it leaves with the article.

## The code

The HTML and CSS are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add reading-progress
```

The line fills on the scene's timeline and range:

```css
.reading-progress-line {
  transform-origin: 0 50%;
  animation: reading-progress-fill linear both;
  animation-timeline: --scene;
  animation-range: var(--scene-range);
}
```

The percentage reads `--scene-progress`. The variable doesn't inherit, so only the scene restyles on each frame, and the bar passes it down with `--scene-progress: inherit`. A registered integer rounds it for the counter:

```css
@property --reading-progress-percent { syntax: "<integer>"; inherits: false; initial-value: 0; }

.reading-progress-percent {
  --scene-progress: inherit;
  --reading-progress-percent: calc(var(--scene-progress) * 100);
  counter-reset: reading-progress var(--reading-progress-percent);
}

.reading-progress-percent::after { content: counter(reading-progress) "%"; }
```

## Variants

- **Just the line.** Drop `progress-var` and the percentage; the line alone costs nothing on the main thread where scroll-driven animations are native.
- **The whole scroller.** To follow a whole scroll container instead of one article, put the line in a [`<scroll-area>`](/elements/scroll-area) and animate it on the area's `--scroll` timeline.
- **Minutes left.** Replace the percentage with a label that counts down: `calc((1 - var(--scene-progress)) * 8)` for an eight-minute read, in place of `var(--scene-progress) * 100`.

## Accessibility

- The bar is `aria-hidden`. Screen readers read the article; a value that changes on every scroll would only be noise, and the reading position is already where the reader is.
- The article is an `<article>` named by its heading, and the headings inside keep the outline.
- The line uses the accent color, and in forced colors it paints with `Highlight` so it stays visible. The bar gets a real edge there, because its glass disappears.
- The bar leaves with the article, so it never covers the comments or the footer that follow.

## Motion

- The line is a `scale` on the compositor, `linear`, because it reports a position rather than decorating one.
- It keeps filling under reduced motion: like a spinner, it tells you something.
- The percentage changes on every frame only on the scene. Nothing else restyles.

## Platform

::tiers{pattern="reading-progress"}
::

## Learned from

Thin progress lines at the top of long reads come from news and publishing sites, and the title-and-percentage bar from reading apps.
