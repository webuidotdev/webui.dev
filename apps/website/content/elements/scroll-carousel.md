---
title: Scroll carousel
description: A native scroll-snap row of slides with previous, next and marker buttons, the active slide, keyboard steps, mouse drag and autoplay that pauses when people need it to.
tag: scroll-carousel
category: Scroll
wave: W1
status: experimental
apg: https://www.w3.org/WAI/ARIA/apg/patterns/carousel/
---

`<scroll-carousel>` is a scroll-snap container that behaves like a carousel. The slides are your HTML and the browser scrolls them, so touch swipes, trackpads, momentum and snapping are native, and the content stays readable without script. The element tracks the slide the row comes to rest on, and drives any button you point at it with `commandfor`: previous and next (disabled at the edges), markers that show the current slide, and a pause button for autoplay. It adds carousel semantics and "2 of 5" slide labels, arrow keys, mouse dragging with a momentum release, and autoplay that pauses on hover and in background tabs, and stops once keyboard focus moves in.

::demo{title="Featured" align="start"}
```html
<section class="hero">
  <h2 id="hero-title" class="visually-hidden">Featured</h2>
  <div class="hero-stage">
    <button type="button" class="hero-toggle" commandfor="featured" command="--toggle-autoplay" aria-label="Autoplay">
      <svg class="icon-pause" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
      <svg class="icon-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.8v12.4c0 .8.9 1.3 1.6.9l9.9-6.2c.6-.4.6-1.3 0-1.7L9.6 4.9C8.9 4.5 8 5 8 5.8Z" fill="currentColor"/></svg>
    </button>

    <scroll-carousel id="featured" aria-labelledby="hero-title" autoplay="6s" loop>
      <div class="hero-slide" aria-labelledby="featured-1">
        <p class="eyebrow">New season</p>
        <h3 id="featured-1">Autumn collection</h3>
        <p>Wool, waxed cotton and deep colors for the shorter days.</p>
        <a href="#autumn" data-variant="solid">Shop the collection</a>
      </div>
      <div class="hero-slide" aria-labelledby="featured-2">
        <p class="eyebrow">Just in</p>
        <h3 id="featured-2">Studio headphones</h3>
        <p>Forty hours of battery, and noise cancelling that adapts to the room.</p>
        <a href="#headphones" data-variant="solid">See the details</a>
      </div>
      <div class="hero-slide" aria-labelledby="featured-3">
        <p class="eyebrow">Outdoors</p>
        <h3 id="featured-3">Trail running</h3>
        <p>Grippy soles and light shells for mud, rock and rain.</p>
        <a href="#trail" data-variant="solid">Find your fit</a>
      </div>
      <div class="hero-slide" aria-labelledby="featured-4">
        <p class="eyebrow">This weekend</p>
        <h3 id="featured-4">Night market</h3>
        <p>Forty stalls, live music and late opening until midnight.</p>
        <a href="#market" data-variant="solid">Plan your visit</a>
      </div>
    </scroll-carousel>

    <button type="button" class="hero-prev" commandfor="featured" command="--prev" aria-label="Previous slide">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
    </button>
    <button type="button" class="hero-next" commandfor="featured" command="--next" aria-label="Next slide">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
    </button>
  </div>

  <div class="hero-markers" role="group" aria-label="Choose a slide">
    <button type="button" commandfor="featured" command="--go" data-index="0">Autumn collection</button>
    <button type="button" commandfor="featured" command="--go" data-index="1">Studio headphones</button>
    <button type="button" commandfor="featured" command="--go" data-index="2">Trail running</button>
    <button type="button" commandfor="featured" command="--go" data-index="3">Night market</button>
  </div>
</section>
```
```css
.hero { display: grid; gap: var(--space-3); inline-size: min(100%, 60rem); margin-inline: auto; }

/* Controls sit over the slides. The carousel is positioned, so the pause button,
   which comes first in the page, needs a level of its own. */
.hero-stage { position: relative; }
.hero-stage > button { position: absolute; z-index: 1; }
.hero-prev, .hero-next { inset-block-start: 50%; translate: 0 -50%; }
.hero-prev { inset-inline-start: var(--space-4); }
.hero-next { inset-inline-end: var(--space-4); }
.hero-toggle { inset-block-start: var(--space-4); inset-inline-end: var(--space-4); }
.hero-toggle[aria-pressed="true"] > .icon-play,
.hero-toggle:not([aria-pressed="true"]) > .icon-pause { display: none; }

/* Focus inside a slide: a light ring with a dark halo reads on any art, in any theme. */
.hero-slide { --focus-ring-color: oklch(from var(--art) 0.99 calc(c * 0.05) h); }
.hero-slide :focus-visible {
  box-shadow: 0 0 0 calc(var(--focus-ring-offset) + var(--focus-ring-width) * 2) oklch(from var(--art) 0.22 calc(c * 0.3) h);
}

.hero-slide {
  --art: var(--color-accent-solid);
  display: grid;
  align-content: end;
  justify-items: start;
  gap: var(--space-2);
  min-block-size: clamp(20rem, 42vw, 26rem);
  padding: var(--space-7) calc(var(--space-4) * 2 + var(--control-height-md)) var(--space-6);
  /* The art is mid to dark whatever the accent, so the text is always light. */
  background:
    linear-gradient(to top, oklch(from var(--art) 0.2 calc(c * 0.2) h / 0.7), transparent 65%),
    radial-gradient(circle at 78% 22%, oklch(from var(--art) 0.86 calc(c * 0.6) calc(h + 40) / 0.9), transparent 38%),
    linear-gradient(135deg, oklch(from var(--art) 0.62 c calc(h - 18)), oklch(from var(--art) 0.42 c calc(h + 24)));
  color: oklch(from var(--art) 0.99 calc(c * 0.05) h);
}
.hero-slide:nth-child(2) { --art: oklch(from var(--color-accent-solid) l c calc(h + 120)); }
.hero-slide:nth-child(3) { --art: oklch(from var(--color-accent-solid) l c calc(h + 200)); }
.hero-slide:nth-child(4) { --art: oklch(from var(--color-accent-solid) l c calc(h + 290)); }
.hero-slide > * { margin: 0; }
.hero-slide h3 { color: inherit; font-size: var(--text-display); line-height: var(--leading-display); letter-spacing: var(--tracking-display); text-wrap: balance; }
.hero-slide p { max-inline-size: 34ch; text-wrap: pretty; }
.hero-slide a { margin-block-start: var(--space-3); }
@media (forced-colors: none) {
  .hero-slide a { background-color: oklch(from var(--art) 0.99 calc(c * 0.05) h); color: oklch(from var(--art) 0.32 calc(c * 0.5) h); }
}
.eyebrow { font-size: var(--text-caption); font-weight: var(--weight-semibold); letter-spacing: var(--tracking-caps); text-transform: uppercase; }

.hero-markers { display: flex; justify-content: center; }

/* On touch screens people swipe: the markers stay as the tap alternative. */
@media (pointer: coarse) {
  .hero-prev, .hero-next { display: none; }
  .hero-slide { padding-inline: var(--space-5); }
}
```
::

## Anatomy

::anatomy{tag="scroll-carousel"}
```html
<!-- Optional: the pause button comes before the slides (WCAG 2.2.2) -->
<button commandfor="gallery" command="--toggle-autoplay" aria-label="Autoplay">…</button>

<scroll-carousel id="gallery" aria-label="Featured" autoplay="6s">  <!-- the host scrolls and snaps -->
  <figure>…</figure>                  <!-- every element child is a slide: any markup -->
  <figure>…</figure>
</scroll-carousel>

<!-- Controls: any buttons, anywhere on the page -->
<button commandfor="gallery" command="--prev" aria-label="Previous slide">…</button>
<button commandfor="gallery" command="--next" aria-label="Next slide">…</button>
<div role="group" aria-label="Choose a slide">
  <button commandfor="gallery" command="--go" data-index="0">First slide's title</button>
</div>
```
::

- **The host is the scroller.** It scrolls on the inline axis with mandatory snapping, and each slide snaps to its start (or its center with `snap-align="center"`). How wide slides are, and the gaps between them, is up to the skin and to you: the skin lays them out in a grid, one per view by default, or several with `--slide-size`.
- **Slides are yours.** Every element child is a slide; `hidden` children are skipped. The element marks the active one with `data-active`. A plain container slide (`<div>`, `<section>`, or a `<figure>` without a caption) gets `role="group"`, the "slide" role description and an "n of N" name, keeping any name you wrote. A link, button, image, article or captioned figure keeps its own role and name, so put interactive content and images inside a `<div>` slide.
- **Controls are yours too.** Plain buttons with `commandfor` and one of the four commands. They can sit over the slides, under them or in a header. `--go` takes the slide number from `data-index`, starting at 0.

## Examples

### Peeking cards

Set `--slide-size` to show several slides at once, and `--scroll-carousel-inset-override` to line the first card up with your content while the next one peeks past the edge. Each press of next moves one card, and the buttons disable themselves at either end.

::demo{title="Recipes" height="420" align="start"}
```html
<section class="recipes" aria-labelledby="recipes-title">
  <header>
    <h2 id="recipes-title">Cook this week</h2>
    <div class="recipes-arrows">
      <button type="button" commandfor="recipes" command="--prev" aria-label="Previous recipes">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
      <button type="button" commandfor="recipes" command="--next" aria-label="Next recipes">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
    </div>
  </header>
  <scroll-carousel id="recipes" aria-labelledby="recipes-title">
    <div class="recipe"><a href="#miso"><span class="recipe-art" aria-hidden="true"></span><strong>Miso aubergine</strong><span>35 min · Vegetarian</span></a></div>
    <div class="recipe"><a href="#orzo"><span class="recipe-art" aria-hidden="true"></span><strong>Lemon orzo</strong><span>20 min · Quick</span></a></div>
    <div class="recipe"><a href="#leeks"><span class="recipe-art" aria-hidden="true"></span><strong>Charred leeks</strong><span>40 min · Seasonal</span></a></div>
    <div class="recipe"><a href="#gnocchi"><span class="recipe-art" aria-hidden="true"></span><strong>Brown butter gnocchi</strong><span>30 min · Comfort</span></a></div>
    <div class="recipe"><a href="#galette"><span class="recipe-art" aria-hidden="true"></span><strong>Plum galette</strong><span>1 hr · Baking</span></a></div>
    <div class="recipe"><a href="#dal"><span class="recipe-art" aria-hidden="true"></span><strong>Coconut dal</strong><span>45 min · Vegan</span></a></div>
  </scroll-carousel>
</section>
```
```css
.recipes {
  --slide-size: min(72%, 15rem);
  --scroll-carousel-inset-override: var(--space-5);
  display: grid;
  gap: var(--space-3);
  inline-size: min(100%, 52rem);
  margin-inline: auto;
}

.recipes header { display: flex; align-items: center; justify-content: space-between; gap: var(--space-4); padding-inline: var(--space-5); }
.recipes h2 { margin: 0; font-size: var(--text-heading); line-height: var(--leading-heading); }
.recipes-arrows { display: flex; gap: var(--space-2); }

.recipe > a { display: grid; gap: var(--space-1); color: var(--color-text-primary); text-decoration: none; }
.recipe strong { font-size: var(--text-control); font-weight: var(--weight-medium); }
.recipe span:last-child { color: var(--color-text-secondary); font-size: var(--text-caption); }
.recipe-art {
  --hue: 0;
  aspect-ratio: 4 / 5;
  margin-block-end: var(--space-2);
  border-radius: var(--radius-xl);
  background:
    radial-gradient(60% 50% at 30% 25%, oklch(from var(--color-accent-solid) 0.92 calc(c * 0.4) calc(h + var(--hue) + 30) / 0.8), transparent),
    linear-gradient(160deg, oklch(from var(--color-accent-solid) 0.78 calc(c * 0.6) calc(h + var(--hue))), oklch(from var(--color-accent-solid) 0.5 c calc(h + var(--hue) + 30)));
  outline: 1px solid var(--color-border-image);
  outline-offset: -1px;
}
.recipe:nth-child(2) .recipe-art { --hue: 60; }
.recipe:nth-child(3) .recipe-art { --hue: 120; }
.recipe:nth-child(4) .recipe-art { --hue: 180; }
.recipe:nth-child(5) .recipe-art { --hue: 240; }
.recipe:nth-child(6) .recipe-art { --hue: 300; }

/* The slides are rounded by the skin; these cards draw their own art instead. */
#recipes > .recipe { border-radius: var(--radius-xl); overflow: visible; }
```
::

Each slide is a `<div>` holding a link: the slide is a named group, and the link keeps its own role and name. The carousel itself stays out of the tab order, because Tab moves from link to link, and the browser scrolls each focused card into view.

### Product gallery with thumbnails

Markers can be anything, including thumbnails. The skin frames a marker that holds an image as a small photo, and outlines the current one.

::demo{title="Ceramic mug" height="560"}
```html
<div class="gallery">
  <scroll-carousel id="mug" aria-label="Photos of the ceramic mug">
    <figure data-glaze="sage"><svg role="img" aria-label="Sage glaze" viewBox="0 0 480 360"><use href="#mug-art"/></svg></figure>
    <figure data-glaze="clay"><svg role="img" aria-label="Clay glaze" viewBox="0 0 480 360"><use href="#mug-art"/></svg></figure>
    <figure data-glaze="ink"><svg role="img" aria-label="Ink glaze" viewBox="0 0 480 360"><use href="#mug-art"/></svg></figure>
    <figure data-glaze="sand"><svg role="img" aria-label="Sand glaze" viewBox="0 0 480 360"><use href="#mug-art"/></svg></figure>
  </scroll-carousel>
  <div class="gallery-thumbs" role="group" aria-label="Glazes">
    <button type="button" commandfor="mug" command="--go" data-index="0" data-glaze="sage"><svg role="img" aria-label="Sage" viewBox="0 0 480 360"><use href="#mug-art"/></svg></button>
    <button type="button" commandfor="mug" command="--go" data-index="1" data-glaze="clay"><svg role="img" aria-label="Clay" viewBox="0 0 480 360"><use href="#mug-art"/></svg></button>
    <button type="button" commandfor="mug" command="--go" data-index="2" data-glaze="ink"><svg role="img" aria-label="Ink" viewBox="0 0 480 360"><use href="#mug-art"/></svg></button>
    <button type="button" commandfor="mug" command="--go" data-index="3" data-glaze="sand"><svg role="img" aria-label="Sand" viewBox="0 0 480 360"><use href="#mug-art"/></svg></button>
  </div>
</div>

<svg hidden>
  <symbol id="mug-art" viewBox="0 0 480 360">
    <ellipse cx="236" cy="290" rx="120" ry="13" fill="currentColor" opacity=".12"/>
    <path d="M320 150h22a46 46 0 0 1 0 92h-22" fill="none" stroke="currentColor" stroke-width="22"/>
    <rect x="144" y="100" width="184" height="190" rx="30" fill="currentColor"/>
    <rect x="166" y="122" width="22" height="148" rx="11" fill="Canvas" opacity=".22"/>
  </symbol>
</svg>
```
```css
.gallery { display: grid; gap: var(--space-3); inline-size: min(100%, 30rem); }
.gallery svg { display: block; aspect-ratio: 4 / 3; background: var(--backdrop); }
.gallery-thumbs { display: flex; gap: var(--space-2); }

[data-glaze="sage"] { --glaze: 150; color: oklch(0.63 0.06 var(--glaze)); }
[data-glaze="clay"] { --glaze: 45; color: oklch(0.6 0.12 var(--glaze)); }
[data-glaze="ink"] { --glaze: 265; color: oklch(0.4 0.07 var(--glaze)); }
[data-glaze="sand"] { --glaze: 85; color: oklch(0.78 0.07 var(--glaze)); }
[data-glaze] { --backdrop: oklch(0.94 0.02 var(--glaze)); }

@media (prefers-color-scheme: dark) {
  [data-glaze] { --backdrop: oklch(0.3 0.02 var(--glaze)); }
}
```
::

Each marker's name ("Sage") comes from its image. A marker's own text works the same way: the skin hides dot markers' text on screen and screen readers still read it.

### Full bleed on phones

On a phone the slides run edge to edge and people swipe; the dots float over the photo on the overlay material. Set `--scroll-carousel-radius-override: 0px` for square corners.

::demo{title="Listing photos" device="phone" scheme="dark" align="start" padding="0"}
```html
<article class="listing">
  <div class="listing-photos">
    <scroll-carousel id="cabin" aria-label="Photos of the cabin">
      <div class="photo" role="img" aria-label="The cabin at dusk, lights on"></div>
      <div class="photo" role="img" aria-label="Living room with a wood stove"></div>
      <div class="photo" role="img" aria-label="Bedroom under the eaves"></div>
      <div class="photo" role="img" aria-label="Deck over the lake"></div>
      <div class="photo" role="img" aria-label="Lake at sunrise"></div>
    </scroll-carousel>
    <div class="listing-dots" role="group" aria-label="Choose a photo">
      <button type="button" commandfor="cabin" command="--go" data-index="0">Photo 1</button>
      <button type="button" commandfor="cabin" command="--go" data-index="1">Photo 2</button>
      <button type="button" commandfor="cabin" command="--go" data-index="2">Photo 3</button>
      <button type="button" commandfor="cabin" command="--go" data-index="3">Photo 4</button>
      <button type="button" commandfor="cabin" command="--go" data-index="4">Photo 5</button>
    </div>
  </div>
  <div class="listing-body">
    <h2>Lakeside cabin</h2>
    <p>Two bedrooms, a wood stove and a deck over the water. Ninety minutes from the city.</p>
    <p class="listing-price"><strong>$184</strong> a night</p>
  </div>
</article>
```
```css
.listing { display: grid; }
.listing-photos { position: relative; }

#cabin { --scroll-carousel-radius-override: 0px; --scroll-carousel-bleed-override: 0px; }

.photo {
  --hue: 250;
  aspect-ratio: 4 / 5;
  background:
    radial-gradient(40% 30% at 70% 30%, oklch(0.9 0.1 calc(var(--hue) + 70) / 0.9), transparent),
    linear-gradient(to top, oklch(0.25 0.05 var(--hue)) 0 30%, transparent 30.5%),
    linear-gradient(170deg, oklch(0.55 0.12 var(--hue)), oklch(0.32 0.08 calc(var(--hue) + 30)));
}
.photo:nth-child(2) { --hue: 40; }
.photo:nth-child(3) { --hue: 330; }
.photo:nth-child(4) { --hue: 200; }
.photo:nth-child(5) { --hue: 80; }

.listing-dots {
  position: absolute;
  inset-block-end: var(--space-3);
  inset-inline: 0;
  inline-size: fit-content;
  margin-inline: auto;
  display: flex;
  padding-inline: var(--space-1);
  border-radius: var(--radius-full);
  background: var(--material-overlay);
  backdrop-filter: blur(var(--material-blur)) saturate(var(--material-saturate));
  /* Dark glass in both schemes, and dots drawn in white over the photos. */
  color-scheme: dark;
  --color-text-primary: var(--color-text-on-accent);
  --scroll-carousel-marker-size-override: 0.375rem;
}

.listing-body { display: grid; gap: var(--space-2); padding: var(--space-5); }
.listing-body > * { margin: 0; }
.listing-body h2 { font-size: var(--text-heading); line-height: var(--leading-heading); }
.listing-body p { color: var(--color-text-secondary); text-wrap: pretty; }
.listing-price { color: var(--color-text-primary); }
```
::

There are no arrows here: people on touch screens swipe, and the dots are the tap alternative (WCAG 2.5.7). Each photo is a `role="img"` with its own name, so it keeps that role instead of the slide semantics. With a mouse, drag the photos: the row follows the pointer and glides to the nearest photo when you let go.

### Centered, with a slide effect

`snap-align="center"` centers each slide, and the padding lets the first and last slide reach the middle too. The padding and `--slide-size` are measured against the carousel's container, so let the carousel span it. Add `data-effect="scale"` for the skin's optional effect: slides shrink and dim as they leave the center, bound to each slide's view timeline so it runs on the compositor. Under reduced motion the slides only dim, without scaling.

::demo{title="Palettes" height="360"}
```html
<div class="palettes">
  <scroll-carousel id="palettes" aria-label="Palettes" snap-align="center" data-effect="scale">
    <div class="swatch"><h3>Dawn</h3><p>Soft coral and cream</p></div>
    <div class="swatch"><h3>Moss</h3><p>Forest greens</p></div>
    <div class="swatch"><h3>Harbor</h3><p>Slate and sea blue</p></div>
    <div class="swatch"><h3>Dusk</h3><p>Violet into ink</p></div>
    <div class="swatch"><h3>Ember</h3><p>Rust and amber</p></div>
  </scroll-carousel>
  <div class="palettes-arrows">
    <button type="button" commandfor="palettes" command="--prev" aria-label="Previous palette">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
    </button>
    <button type="button" commandfor="palettes" command="--next" aria-label="Next palette">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
    </button>
  </div>
</div>
```
```css
/* Centered slides are sized against the carousel's container: the carousel spans it. */
.palettes { --slide-size: min(68%, 18rem); display: grid; gap: var(--space-3); inline-size: min(100%, 44rem); }

.swatch {
  --hue: 30;
  display: grid;
  align-content: end;
  gap: var(--space-1);
  aspect-ratio: 4 / 3;
  padding: var(--space-4);
  background: linear-gradient(150deg, oklch(0.86 0.09 var(--hue)), oklch(0.58 0.14 calc(var(--hue) + 25)));
  color: oklch(0.2 0.04 var(--hue));
}
.swatch:nth-child(2) { --hue: 140; }
.swatch:nth-child(3) { --hue: 230; }
.swatch:nth-child(4) { --hue: 290; }
.swatch:nth-child(5) { --hue: 50; }
.swatch > * { margin: 0; }
.swatch h3 { color: inherit; font-size: var(--text-title); }
.swatch p { font-size: var(--text-caption); }

.palettes-arrows { display: flex; justify-content: center; gap: var(--space-2); }
```
::

Bind your own keyframes to the same timelines: each slide's `view(inline)`, or the carousel's own `--carousel` scroll timeline. Firefox has no scroll-driven animations yet; there the element scrubs your slide animations from scroll instead.

```css
@media (prefers-reduced-motion: no-preference) {
  #palettes > * {
    animation: tilt linear both;
    animation-timeline: view(inline);
  }
}

@keyframes tilt {
  from { rotate: y 18deg; }
  50% { rotate: none; }
  to { rotate: y -18deg; }
}
```

### Right to left

In a right-to-left page the slides run from the right. Next moves left, the arrow keys follow what people see (← is the next slide), and the skin mirrors the arrow icons. The slide labels and the "carousel" role description follow the page language.

::demo{title="Recipes in Hebrew" dir="rtl" height="380" align="start"}
```html
<section class="rtl-shelf" lang="he" aria-labelledby="he-title">
  <header>
    <h2 id="he-title">מתכונים לשבוע</h2>
    <div class="rtl-arrows">
      <button type="button" commandfor="he-recipes" command="--prev" aria-label="המתכונים הקודמים">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
      <button type="button" commandfor="he-recipes" command="--next" aria-label="המתכונים הבאים">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
    </div>
  </header>
  <scroll-carousel id="he-recipes" aria-labelledby="he-title">
    <div class="dish"><span class="dish-art" aria-hidden="true"></span><h3>שקשוקה</h3><p>25 דקות</p></div>
    <div class="dish"><span class="dish-art" aria-hidden="true"></span><h3>חומוס</h3><p>40 דקות</p></div>
    <div class="dish"><span class="dish-art" aria-hidden="true"></span><h3>פלאפל</h3><p>30 דקות</p></div>
    <div class="dish"><span class="dish-art" aria-hidden="true"></span><h3>סביח</h3><p>20 דקות</p></div>
    <div class="dish"><span class="dish-art" aria-hidden="true"></span><h3>מלבי</h3><p>15 דקות</p></div>
  </scroll-carousel>
</section>
```
```css
.rtl-shelf { --slide-size: min(40%, 12rem); display: grid; gap: var(--space-3); inline-size: min(100%, 44rem); margin-inline: auto; }
.rtl-shelf header { display: flex; align-items: center; justify-content: space-between; }
.rtl-shelf h2 { margin: 0; font-size: var(--text-heading); }
.rtl-arrows { display: flex; gap: var(--space-2); }

.dish { display: grid; gap: var(--space-1); }
.dish > * { margin: 0; }
.dish h3 { font-size: var(--text-control); font-weight: var(--weight-medium); }
.dish p { color: var(--color-text-secondary); font-size: var(--text-caption); }
.dish-art {
  --hue: 30;
  aspect-ratio: 1;
  margin-block-end: var(--space-2);
  border-radius: var(--radius-xl);
  background: linear-gradient(160deg, oklch(0.82 0.1 var(--hue)), oklch(0.55 0.14 calc(var(--hue) + 20)));
}
.dish:nth-child(2) .dish-art { --hue: 80; }
.dish:nth-child(3) .dish-art { --hue: 130; }
.dish:nth-child(4) .dish-art { --hue: 280; }
.dish:nth-child(5) .dish-art { --hue: 350; }
#he-recipes > .dish { border-radius: 0; overflow: visible; }
```
::

### Native controls

::callout{tone="info" title="Soon"}
`::scroll-button()` and `::scroll-marker` are in Chromium only. Elsewhere the carousel looks and works like one without controls, so add your own buttons where they matter.
::

With `native-controls`, the skin asks the browser to draw the arrows and a row of markers, with no buttons in your HTML. The browser disables the arrows at the edges and keeps the markers in sync; the element steps back and leaves any invokers alone. Name the arrows with `label-prev` and `label-next`. Give the carousel a block or grid parent: Chromium draws no markers for a scroller whose parent is a flex container.

::demo{title="Colors" height="400" align="start"}
```html
<scroll-carousel id="colors" aria-label="Accent colors" native-controls label-prev="Previous color" label-next="Next color">
  <div class="color" aria-label="Violet"><h3>Violet</h3></div>
  <div class="color" aria-label="Rose"><h3>Rose</h3></div>
  <div class="color" aria-label="Amber"><h3>Amber</h3></div>
  <div class="color" aria-label="Teal"><h3>Teal</h3></div>
  <div class="color" aria-label="Indigo"><h3>Indigo</h3></div>
</scroll-carousel>
```
```css
#colors { --slide-size: min(80%, 20rem); inline-size: min(100%, 40rem); }

.color {
  --hue: 300;
  display: grid;
  align-content: end;
  aspect-ratio: 3 / 2;
  padding: var(--space-4);
  background: linear-gradient(150deg, oklch(0.64 0.12 var(--hue)), oklch(0.44 0.14 calc(var(--hue) + 20)));
  color: oklch(0.99 0 0);
}
.color:nth-child(2) { --hue: 10; }
.color:nth-child(3) { --hue: 75; }
.color:nth-child(4) { --hue: 185; }
.color:nth-child(5) { --hue: 265; }
.color h3 { margin: 0; color: inherit; font-size: var(--text-title); }
```
::

### Listening for the slide

`slidechange` fires once the row comes to rest on another slide, whatever moved it: a swipe, a button, a key or autoplay. `index` reads the current slide and scrolls when you set it.

```js
const carousel = document.querySelector('#featured')

carousel.addEventListener('slidechange', (event) => {
  analytics.track('slide', { index: event.detail.index, previous: event.detail.previous })
})

carousel.index = 2 // scrolls to the third slide
```

### In frameworks

The element is plain HTML, so frameworks set its properties and listen to its events:

```vue [Vue]
<scroll-carousel id="photos" aria-label="Photos" :index="index" @slidechange="index = $event.detail.index">
  <img v-for="photo in photos" :key="photo.id" :src="photo.src" :alt="photo.alt">
</scroll-carousel>
```

```tsx [React 19]
<scroll-carousel id="photos" aria-label="Photos" index={index} onslidechange={(event) => setIndex(event.detail.index)}>
  {photos.map((photo) => <img key={photo.id} src={photo.src} alt={photo.alt} />)}
</scroll-carousel>
```

Slides that frameworks add or remove are picked up, and their labels renumbered; so are buttons rendered after the carousel.

## API

::api{tag="scroll-carousel"}
::

## Styling

The element sets states and ARIA; the skin (or your CSS) draws everything. Slides are your elements, so style them directly.

| State | When |
| --- | --- |
| `:state(overflow)` | There is more than one view of slides to scroll through. |
| `:state(at-start)`, `:state(at-end)` | The row is at its first or last position. Both are set when nothing overflows. |
| `:state(controls)` | Buttons drive the carousel, or native controls are on: the scrollbar hides. |
| `:state(dragging)` | A mouse is dragging the row, until its release has come to rest. Snapping is off meanwhile. |
| `:state(playing)` | Autoplay is rotating right now: on, and nothing is pausing it. |

| Hook | On | When |
| --- | --- | --- |
| `[data-active]` | a slide | The slide the carousel rests on. |
| `[aria-current="true"]` | a `--go` button | Its slide is the active one. |
| `[aria-disabled="true"]` | a `--prev` or `--next` button | The row is at that edge (never with `loop`). |
| `[aria-pressed]` | the `--toggle-autoplay` button | `true` while autoplay is on, even while a hover pauses it; `false` once keyboard focus or the button stopped it. |

| Timeline | What it tracks |
| --- | --- |
| `--carousel` | The carousel's inline scroll progress, for progress bars and parallax. |

| Skin token | Default | Override on any ancestor |
| --- | --- | --- |
| `--slide-size` | `100%` | set it directly, on the carousel or an ancestor |
| `--scroll-carousel-gap` | `var(--space-3)` | `--scroll-carousel-gap-override` |
| `--scroll-carousel-inset` | `0px` | `--scroll-carousel-inset-override` |
| `--scroll-carousel-bleed` | `var(--space-1)` | `--scroll-carousel-bleed-override` |
| `--scroll-carousel-radius` | `var(--radius-2xl)` | `--scroll-carousel-radius-override` |
| `--scroll-carousel-control-size` | `var(--control-height-md)` | `--scroll-carousel-control-size-override` |
| `--scroll-carousel-marker-size` | `0.5rem` | `--scroll-carousel-marker-size-override` |
| `--scroll-carousel-thumbnail-size` | `3.5rem` | `--scroll-carousel-thumbnail-size-override` |

The skin styles buttons by their command. Other elements share `--prev`, `--next` and `--go`, so it only styles the ones that look like carousel controls:

- `--prev`, `--next` and `--toggle-autoplay` icon buttons (an `svg` child and an `aria-label` or `aria-labelledby`) become round buttons on the raised material. A "Next" button with text keeps the base button look.
- `--go` buttons with a `data-index` become dots, and the current one stretches into a pill over 250 ms (at once when you pick a marker from the keyboard). A resting dot is drawn at half the text color, about 3:1 against the page, and at 70% under higher contrast.
- `--go` buttons holding an image become thumbnails.

The bleed pads the row vertically so focus rings and shadows aren't clipped by the scroller.

```css
/* A progress bar driven by the carousel's own timeline. */
.progress {
  transform-origin: left;
  animation: grow linear both;
  animation-timeline: --carousel;
}
.progress:dir(rtl) { transform-origin: right; }
@keyframes grow { from { scale: 0 1; } }

/* Highlight the resting slide. */
#recipes > [data-active] .recipe-art {
  outline: 2px solid var(--color-accent-solid);
}
```

Inside the carousel, `--carousel` works by name. To use it outside, for example on a progress bar under the slides, put `timeline-scope: --carousel` on an ancestor they share. Keep one carousel per scope: with two, the name matches neither.

## Accessibility

::keyboard-map
---
keys:
  - keys: [Tab]
    action: Moves through the slides' links and buttons, scrolling each into view. A carousel with nothing focusable inside takes focus itself. Focus inside stops autoplay.
  - keys: [ArrowRight, ArrowLeft]
    action: With focus on the carousel, moves one slide, instantly. Right to left, ← moves to the next slide. With loop, they wrap around.
  - keys: [Home, End]
    action: With focus on the carousel, moves to the first or the last slide.
  - keys: [Enter, Space]
    action: On a control, runs its command. Controls pressed from the keyboard move without animating.
---
::

- **Semantics.** The carousel is a region with the "carousel" role description, and each container slide a group with the "slide" role description and an "n of N" name, following the APG carousel pattern. Name the carousel with `aria-label` or `aria-labelledby`; a slide you name yourself (for example `aria-labelledby` its heading) keeps its name. `label-slide="Photo {index} of {count}"` changes the generated names, and the strings follow the page language.
- **Roles are never taken away.** Links, buttons, images, articles, captioned figures and slides with a role of their own keep their role and name, and get no "slide" role description. For the slide semantics, wrap them in a `<div>` slide. In development, the console says which slides it skipped.
- **Nothing is hidden.** Slides out of view stay in the accessibility tree and the tab order, because they stay scrollable. Screen reader users can read them in order without the controls.
- **Controls.** Previous and next get `aria-disabled` at the edges instead of `disabled`, so focus never falls off them. Markers get `aria-current`. Moving with a control announces the new slide's name through a polite live region. Give icon buttons an `aria-label`, and put markers in a group named for what they choose.
- **Autoplay (WCAG 2.2.2).** Always add a `--toggle-autoplay` button, before the slides so it is reached first. It gets `aria-pressed`. Rotation pauses while the pointer is over the slides or the arrows, while the page is hidden and while the carousel is off screen, and resumes with the time that was left. Once keyboard focus moves into the slides or onto a control that navigates them, rotation stops and `aria-pressed` turns `false`: only the pause button starts it again, as the APG carousel requires. While it rotates the carousel is `aria-live="off"`, so slides don't interrupt; stopped, it is `polite`. Under reduced motion autoplay starts stopped, and only the pause button starts it.
- **Dragging (WCAG 2.5.7).** Every swipe and drag has a single-pointer alternative: the arrows, the markers or both.
- **Targets.** Arrows are 40px, and 44px on touch screens; dot markers are 24px with a 44px-tall hit area on touch screens, without overlapping their neighbors.
- **Motion.** Keyboard steps are instant, and so are arrow and marker moves under reduced motion. Going around the end with `loop` fades the slides out and back in (150 ms, then 200 ms) instead of rewinding past every slide, also under reduced motion. A released mouse drag glides to its slide; under reduced motion it glides without the throw's speed. Grabbing the slides while they move stops them under the pointer. Under reduced motion the skin's slide effect only dims.
- **Forced colors.** Dots draw in system colors with the current one in `Highlight`, thumbnails frame in `Highlight`, and disabled arrows turn `GrayText`.

See the [ARIA Authoring Practices carousel pattern](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/).

## Platform

::tiers{tag="scroll-carousel"}
::

- **Scroll snap** does the moving everywhere; without script the row still scrolls and snaps.
- **Without `scrollend`** (Safari before 26.2) the element waits for scrolling to stop before it reports the slide.
- **`scrollsnapchange`** is used only as a hint where it exists; the resting slide is always read from geometry.
- **Without scroll-driven animations** (Firefox) the element scrubs slide effects from scroll with Motion, loaded only when a slide has an animation.
- **Without invoker commands** load `webui.dev/polyfills` for Safari before 26.2 and Firefox before 144.
- **`::scroll-button` and `::scroll-marker`** (Chromium) draw the native controls; elsewhere `native-controls` does nothing.

## Patterns

::card-grid
:pattern-card{name="carousel"}
::
