---
title: Scroll scene
description: Scroll-driven effects written once in plain CSS. Your keyframes run on the scene's view timeline natively, are scrubbed from the scroll position where scroll-driven animations are missing, and the scene reports whether it's in view, before, inside or past its range.
tag: scroll-scene
category: Scroll
wave: W3
status: experimental
apg: https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html
---

`<scroll-scene>` names its own position in the scroller as the `--scene` view timeline. You write ordinary `@keyframes` and bind them with `animation-timeline: --scene`: in Chromium and Safari they run on the platform's scroll-driven animations, off the main thread; in Firefox, where those don't exist yet, the element pauses the same animations and scrubs them from the scroll position. One set of keyframes serves every browser. The scene also reports where it is, as states you style with `:state()`: in view, before or past its range, and entered once the range has completed.

::demo{title="What's new" device="phone" align="start" padding="0"}
```html
<main class="news">
  <header>
    <p class="news-version">Version 4.2</p>
    <h1>What's new</h1>
    <p>Faster search, drafts that work offline and a new way to share.</p>
  </header>

  <scroll-scene range="entry 0% cover 40%" once>
    <article class="update" data-scene="rise">
      <span class="update-art" aria-hidden="true"></span>
      <h2>Offline drafts</h2>
      <p>Write on the train or on a plane. Drafts sync the moment you're back online.</p>
    </article>
  </scroll-scene>
  <scroll-scene range="entry 0% cover 40%" once>
    <article class="update" data-scene="rise">
      <span class="update-art" aria-hidden="true"></span>
      <h2>Search as you type</h2>
      <p>Results appear with the first letter, ranked by what you opened most recently.</p>
    </article>
  </scroll-scene>
  <scroll-scene range="entry 0% cover 40%" once>
    <article class="update" data-scene="rise">
      <span class="update-art" aria-hidden="true"></span>
      <h2>Share with a link</h2>
      <p>Invite people and teams in one step, and choose who can edit.</p>
    </article>
  </scroll-scene>
  <scroll-scene range="entry 0% cover 40%" once>
    <article class="update" data-scene="rise">
      <span class="update-art" aria-hidden="true"></span>
      <h2>Every version kept</h2>
      <p>Go back to any earlier version of a page, or compare two side by side.</p>
    </article>
  </scroll-scene>
  <scroll-scene range="entry 0% cover 40%" once>
    <article class="update" data-scene="rise">
      <span class="update-art" aria-hidden="true"></span>
      <h2>Light and dark</h2>
      <p>Follows your system, or pick the look you like for each device.</p>
    </article>
  </scroll-scene>
</main>
```
```css
.news {
  display: grid;
  gap: var(--space-4);
  padding: max(var(--space-7), env(safe-area-inset-top, 0px)) var(--space-4) var(--space-9);
}

.news header { display: grid; gap: var(--space-2); margin-block-end: var(--space-4); }
.news header > * { margin: 0; }
.news h1 { font-size: var(--text-display); letter-spacing: var(--tracking-display); }
.news header p:last-child { color: var(--color-text-secondary); text-wrap: pretty; }
.news-version { color: var(--color-accent-text); font-size: var(--text-caption); font-weight: var(--weight-semibold); }

.update {
  display: grid;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-3) var(--space-5);
  border-radius: var(--radius-2xl);
  background: var(--color-bg-surface);
  box-shadow: var(--shadow-border), var(--shadow-1);
}

.update > * { margin: 0; }
.update h2 { padding-inline: var(--space-2); font-size: var(--text-heading); }
.update p { padding-inline: var(--space-2); color: var(--color-text-secondary); text-wrap: pretty; }

/* Concentric corners: the art sits 12px inside a 16px card. */
.update-art {
  --hue: 0;
  aspect-ratio: 16 / 9;
  margin-block-end: var(--space-2);
  border-radius: calc(var(--radius-2xl) - var(--space-3));
  background: linear-gradient(150deg,
    oklch(from var(--color-accent-solid) 0.8 calc(c * 0.6) calc(h + var(--hue))),
    oklch(from var(--color-accent-solid) 0.5 c calc(h + var(--hue) + 40)));
}

scroll-scene:nth-of-type(3n + 2) .update-art { --hue: 60; }
scroll-scene:nth-of-type(3n) .update-art { --hue: 140; }
```
::

Scroll the phone: each card rises into place as it arrives, following your finger, and stays once it has (`once`). The effect is the skin's `data-scene="rise"`; the cards already on screen when the page opens show at their place in the range, so nothing animates on load.

## Anatomy

::anatomy{tag="scroll-scene"}
```html
<scroll-scene range="entry 0% cover 40%" once>   <!-- the subject of the --scene view timeline -->
  <img class="reveal" src="…" alt="…">            <!-- yours: any content, any CSS -->
</scroll-scene>

<style>
  @keyframes rise { from { opacity: 0; translate: 0 2rem; } }

  @media (prefers-reduced-motion: no-preference) {
    .reveal {
      animation: rise linear both;              /* no duration: the scroll is the clock */
      animation-timeline: --scene;              /* after the shorthand, which resets it */
      animation-range: var(--scene-range);      /* the scene's range, in every browser */
    }
  }
</style>
```
::

- **The scene is the subject.** Its box, not the animated element, decides the progress, so a card, its picture and its caption can all move on one timeline. It's a plain block: it adds no nodes, no overflow and no paint.
- **Give every animation a fill mode** (`both`), and leave its duration out. Without scroll timelines a duration of `auto` is 0, and an unfilled animation would be over before the fallback could find it.
- **`range`** is the part of the timeline the scene cares about, in `animation-range` syntax: `cover` (the default), `contain`, `entry`, `exit`, `entry-crossing`, `exit-crossing`, or an explicit range such as `entry 0% cover 40%`. It sets the states, and it's published as `--scene-range`, so `animation-range: var(--scene-range)` keeps every effect on the same range.
- **`once`** plays the scene once: each animation holds its end state from the moment it gets there, and `entered` stays set. Content that arrives after the range completed starts at its end.
- **`axis`** is `block` (the default), `inline`, `x` or `y`, as in `view-timeline-axis`.
- **The scroller** is the nearest ancestor that scrolls, as for any view timeline. `source` names another one.

## Examples

### Parallax layers

The skin's `data-scene="parallax"` drifts a layer against the scroll across the whole time the scene is visible. Give each layer its own depth with `--scroll-scene-depth-override`: the farther the layer, the further it drifts, so it seems to move slower. Each line of the title fades on its own `view()` timeline as it crosses the top of the screen, linear, so nothing is faded while it can still be read. The scene clips the layers, and each layer is larger than the scene by its drift, so an edge never shows.

::demo{title="Evening ridge" device="phone" scheme="dark" align="start" padding="0"}
```html
<!-- A scheme island: the scenery is dusk in either scheme, and the text sits on it. -->
<scroll-scene class="ridge" range="exit" data-color-scheme="dark">
  <div class="ridge-sky" data-scene="parallax" aria-hidden="true"></div>
  <div class="ridge-far" data-scene="parallax" aria-hidden="true"></div>
  <div class="ridge-near" data-scene="parallax" aria-hidden="true"></div>
  <div class="ridge-title">
    <p>Autumn walks</p>
    <h1>Walk the ridge at golden hour</h1>
  </div>
</scroll-scene>
<section class="ridge-after">
  <h2>Routes this season</h2>
  <p>Twelve guided routes through the high valleys, from an easy two-day loop to a five-day crossing of the northern tarns. Each one ends at a warm room, with dinner and a dry pair of socks.</p>
  <p>Groups are small, never more than eight people, and every route has a guide who has walked it in all four seasons.</p>
</section>
```
```css
.ridge {
  position: relative;
  display: grid;
  align-content: start;
  min-block-size: 100svh;
  overflow: clip;
}

.ridge > [data-scene] { position: absolute; inset: -12% 0; }

.ridge-sky {
  --scroll-scene-depth-override: 18%;
  background: linear-gradient(to bottom,
    oklch(from var(--color-accent-solid) 0.24 calc(c * 0.5) h),
    oklch(from var(--color-accent-solid) 0.45 calc(c * 0.7) calc(h + 40)) 55%,
    oklch(from var(--color-accent-solid) 0.75 calc(c * 0.7) calc(h + 120)));
}

.ridge-far {
  --scroll-scene-depth-override: 9%;
  background: oklch(from var(--color-accent-solid) 0.42 calc(c * 0.55) calc(h + 20));
  clip-path: polygon(0 62%, 14% 50%, 30% 60%, 46% 42%, 62% 56%, 78% 46%, 100% 58%, 100% 100%, 0 100%);
}

.ridge-near {
  --scroll-scene-depth-override: 2%;
  background: oklch(from var(--color-accent-solid) 0.18 calc(c * 0.3) h);
  clip-path: polygon(0 76%, 22% 68%, 44% 78%, 64% 70%, 84% 80%, 100% 72%, 100% 100%, 0 100%);
}

.ridge-title {
  position: relative;
  display: grid;
  gap: var(--space-2);
  padding: max(var(--space-9), env(safe-area-inset-top, 0px)) var(--space-5) 0;
}

.ridge-title > * { margin: 0; }
.ridge-title p { color: var(--color-text-secondary); font-size: var(--text-caption); font-weight: var(--weight-semibold); letter-spacing: var(--tracking-caps); text-transform: uppercase; }
.ridge-title h1 { font-size: var(--text-display); letter-spacing: var(--tracking-display); text-wrap: balance; }

/* Each line fades as it crosses the top of the screen: linear, since an exit follows
   the element leaving. The custom properties repeat the timeline and range where they
   don't parse (Firefox), for the element's fallback. */
@keyframes ridge-leave { to { opacity: 0; translate: 0 -1.5rem; } }
@keyframes ridge-fade { to { opacity: 0; } }

.ridge-title > * {
  --animation-timeline: view();
  --animation-range: exit-crossing;
  animation: ridge-fade linear both;
  animation-timeline: view();
  animation-range: exit-crossing;
}

@media (prefers-reduced-motion: no-preference) {
  .ridge-title > * { animation-name: ridge-leave; }
}

.ridge-after { display: grid; gap: var(--space-3); padding: var(--space-7) var(--space-5) var(--space-9); }
.ridge-after > * { margin: 0; }
.ridge-after p { color: var(--color-text-secondary); text-wrap: pretty; }
```
::

The [parallax hero pattern](/patterns/parallax-hero) builds a full opening screen this way. With reduced motion the layers stay still and the title only fades. `data-color-scheme="dark"` keeps the title and its sky in one scheme, whatever the page's.

### Reading progress

`range="contain"` on a scene taller than the scroller covers exactly the reading: from the article's top reaching the top of the scroller to its end reaching the bottom. The line fills on the scene's timeline, and `progress-var` publishes the same progress as `--scene-progress`, a number from 0 to 1, for the percentage, which keyframes can't draw. The variable doesn't inherit, so only the scene restyles on each frame; pass it to the elements that read it with `--scene-progress: inherit`.

Here the scroller is a [`<scroll-area>`](/elements/scroll-area). To follow a whole scroller rather than one article, animate the line on the area's own `--scroll` timeline instead.

::demo{title="Field notes" height="460"}
```html
<article class="notes">
  <scroll-area data-fade="end" aria-labelledby="notes-title">
    <scroll-scene range="contain" progress-var>
      <div class="notes-bar" aria-hidden="true">
        <span>Field notes</span>
        <span class="notes-percent"></span>
        <span class="notes-line" data-scene="progress"></span>
      </div>
      <div class="notes-body">
        <h2 id="notes-title">What a winter on the coast taught us about light</h2>
        <p>We arrived in the first week of December, when the sun rose after nine and was gone before four. The plan was simple: photograph the same stretch of shore every day at the same hour, and see what changed.</p>
        <p>For the first week, almost nothing did. Then the wind turned north, and the light began to arrive from somewhere new.</p>
        <h3>The low sun</h3>
        <p>In midwinter the sun never climbs far above the horizon. Its light crosses so much air that the blues scatter away, and what reaches the shore is warm even at noon.</p>
        <h3>Weather as a lens</h3>
        <p>On foggy mornings the light had no direction at all, and the rocks that looked heavy on clear days turned into pale shapes floating over water.</p>
        <p>Rain did the opposite. Wet stone turns into a mirror, and every gap in the cloud became a bright patch on the ground.</p>
        <h3>What we'd tell ourselves</h3>
        <p>Stay longer than you planned, keep notes as well as pictures, and keep the same spot. It's the only way to see the light itself.</p>
      </div>
    </scroll-scene>
  </scroll-area>
</article>
```
```css
/* The card is a wrapper: the area's end fade would mask a shadow on the area itself. */
.notes {
  --scroll-scene-bar-size-override: 2px;
  display: grid;
  block-size: 24rem;
  inline-size: min(100%, 36rem);
  margin-inline: auto;
  overflow: clip;
  border-radius: var(--radius-2xl);
  background: var(--color-bg-surface);
  box-shadow: var(--shadow-border), var(--shadow-2);
}

.notes-bar {
  --scene-progress: inherit;
  position: sticky;
  inset-block-start: 0;
  z-index: 1;
  display: flex;
  justify-content: space-between;
  padding: var(--space-3) var(--space-5);
  background: var(--color-bg-surface);
  font-size: var(--text-caption);
  font-weight: var(--weight-semibold);
}

/* A registered integer rounds the share for the counter. */
@property --notes-percent { syntax: "<integer>"; inherits: false; initial-value: 0; }

.notes-percent {
  --scene-progress: inherit;
  --notes-percent: calc(var(--scene-progress) * 100);
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
  counter-reset: read var(--notes-percent);
}

.notes-percent::after { content: counter(read) "%"; }

.notes-line { position: absolute; inset: auto 0 0; border-radius: 0; }

.notes-body { padding: var(--space-4) var(--space-5) var(--space-7); }
.notes-body h2 { margin: 0 0 var(--space-3); font-size: var(--text-title); text-wrap: balance; }
.notes-body h3 { margin: var(--space-5) 0 var(--space-1); font-size: var(--text-body); }
.notes-body p { margin: 0 0 var(--space-3); max-inline-size: 60ch; color: var(--color-text-secondary); text-wrap: pretty; }
```
::

The [reading progress pattern](/patterns/reading-progress) puts the same bar at the top of a whole page.

### Sticky storytelling

A scene's states work without any animation. Each step here is a scene whose range is a single point, `cover 50% cover 50%`: it's `after` once its middle passes the middle of the scroller. The picture on the left is sticky, and each frame crossfades in with a transition when its step is `after`, read with `:has()`. Scroll back, and the frames go back with you.

::demo{title="How a draft travels" height="520"}
```html
<scroll-area class="story" aria-label="How a draft travels">
  <div class="story-grid">
    <div class="story-stage" aria-hidden="true">
      <div class="story-frame"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="12" rx="2"/><path d="M1.5 19.5h21"/></svg><span>On your laptop</span></div>
      <div class="story-frame"><svg viewBox="0 0 24 24"><path d="M7 18a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.5 1.6A3.8 3.8 0 0 1 17.5 18z"/></svg><span>In your account</span></div>
      <div class="story-frame"><svg viewBox="0 0 24 24"><rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/></svg><span>On your phone</span></div>
    </div>
    <div class="story-steps">
      <scroll-scene class="story-step" range="cover 50% cover 50%">
        <h3>You write</h3>
        <p>Every keystroke saves on the device first, so nothing waits for the network, and nothing is lost when it drops.</p>
      </scroll-scene>
      <scroll-scene class="story-step" range="cover 50% cover 50%">
        <h3>It syncs</h3>
        <p>As soon as there's a connection, the changes go up, encrypted on the way. Two edits to the same line keep both versions.</p>
      </scroll-scene>
      <scroll-scene class="story-step" range="cover 50% cover 50%">
        <h3>It's everywhere</h3>
        <p>Open your phone and the draft is there, down to the last word, ready to pick up where you stopped.</p>
      </scroll-scene>
    </div>
  </div>
</scroll-area>
```
```css
.story {
  block-size: 30rem;
  inline-size: min(100%, 44rem);
  margin-inline: auto;
  border-radius: var(--radius-2xl);
  background: var(--color-bg-surface);
  box-shadow: var(--shadow-border), var(--shadow-2);
}

.story { container-type: inline-size; }

/* Narrow: one column, with a shorter sticky picture above the steps. */
.story-grid { display: grid; gap: var(--space-5); padding-inline: var(--space-5); }

.story-stage {
  position: sticky;
  inset-block-start: 0;
  z-index: 1;
  display: grid;
  block-size: 12rem;
  align-content: center;
  padding-block: var(--space-4);
  background: var(--color-bg-surface);
}

@container (width >= 36rem) {
  .story-grid { grid-template-columns: 1fr 1fr; gap: var(--space-6); padding-inline: var(--space-6); }
  .story-stage { block-size: 30rem; padding-block: 0; }
}

.story-frame {
  grid-area: 1 / 1;
  display: grid;
  justify-items: center;
  gap: var(--space-3);
  align-content: center;
  padding: var(--space-5) var(--space-4);
  border-radius: var(--radius-xl);
  background: var(--color-accent-subtle-bg);
  color: var(--color-accent-text);
  font-weight: var(--weight-medium);
  text-align: center;
  opacity: 0;
  scale: var(--enter-scale);
  transition: opacity var(--duration-tab) var(--ease-out), scale var(--duration-tab) var(--ease-out);
}

@container (width >= 36rem) {
  .story-frame { padding-block: var(--space-7); }
  .story-frame svg { inline-size: 4rem; block-size: 4rem; }
}

.story-frame svg { inline-size: 3rem; block-size: 3rem; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }

/* The first frame shows until a later step passes the middle; later frames cover it. */
.story-frame:first-child,
.story:has(.story-step:nth-child(2):state(after)) .story-frame:nth-child(2),
.story:has(.story-step:nth-child(3):state(after)) .story-frame:nth-child(3) {
  opacity: 1;
  scale: 1;
}

.story-steps { display: grid; gap: 10rem; padding-block: 4rem 12rem; }

@container (width >= 36rem) {
  .story-steps { gap: 12rem; padding-block: 12rem; }
}

.story-step { color: var(--color-text-secondary); transition: color var(--duration-hover) var(--ease-out); }
.story-step h3 { margin: 0 0 var(--space-2); font-size: var(--text-heading); }
.story-step p { margin: 0; text-wrap: pretty; }

/* The current step: the last one past the middle, or the first before any is. */
.story-step:state(after):not(:has(~ .story-step:state(after))),
.story-steps:not(:has(> :state(after))) > .story-step:first-child {
  color: var(--color-text-primary);
}
```
::

The steps stay plain text in reading order; the picture is decoration, so it's `aria-hidden`. Transitions, not keyframes, drive the frames here, because the change is a switch, not a position: it can be interrupted and runs the same whichever way you scroll.

### Image reveal

`data-scene="clip"` wipes a picture open, downward from its top edge. Put your own keyframes on the image inside, on the same timeline, and the picture settles from a slight zoom while its frame opens: two motions that start together and end together because they share one clock.

::demo{title="Coast" device="phone" align="start" padding="0"}
```html
<main class="essay">
  <h1>Winter light</h1>
  <p>Three months on one stretch of shore, the same hour every day.</p>

  <scroll-scene range="entry 10% cover 45%" once>
    <figure>
      <div class="essay-photo" data-scene="clip">
        <div class="essay-image" role="img" aria-label="Illustration: a low sun over a grey sea"></div>
      </div>
      <figcaption data-scene="fade">December. The sun never climbs far above the water.</figcaption>
    </figure>
  </scroll-scene>

  <scroll-scene range="entry 10% cover 45%" once>
    <figure>
      <div class="essay-photo" data-scene="clip">
        <div class="essay-image essay-fog" role="img" aria-label="Illustration: rocks fading into fog"></div>
      </div>
      <figcaption data-scene="fade">January. Fog takes the direction out of the light.</figcaption>
    </figure>
  </scroll-scene>

  <scroll-scene range="entry 10% cover 45%" once>
    <figure>
      <div class="essay-photo" data-scene="clip">
        <div class="essay-image essay-rain" role="img" aria-label="Illustration: wet sand reflecting a bright gap in the clouds"></div>
      </div>
      <figcaption data-scene="fade">February. Wet sand turns into a mirror.</figcaption>
    </figure>
  </scroll-scene>
</main>
```
```css
.essay { display: grid; gap: var(--space-5); padding: max(var(--space-7), env(safe-area-inset-top, 0px)) var(--space-4) var(--space-9); }
.essay h1 { margin: 0; font-size: var(--text-display); letter-spacing: var(--tracking-display); }
.essay > p { margin: 0 0 var(--space-5); color: var(--color-text-secondary); text-wrap: pretty; }
.essay figure { display: grid; gap: var(--space-2); margin: 0; }
.essay figcaption { color: var(--color-text-secondary); font-size: var(--text-caption); }

.essay-photo { overflow: clip; border-radius: var(--radius-xl); }

/* Placeholder paintings in the accent's hues. Each color has a dark-scheme twin, so the
   pictures sit in a dark page instead of glowing on it. */
.essay-image {
  --sky-top: light-dark(oklch(from var(--color-accent-solid) 0.6 calc(c * 0.35) calc(h + 50)), oklch(from var(--color-accent-solid) 0.34 calc(c * 0.3) calc(h + 50)));
  --sky-low: light-dark(oklch(from var(--color-accent-solid) 0.84 calc(c * 0.5) calc(h + 110)), oklch(from var(--color-accent-solid) 0.56 calc(c * 0.4) calc(h + 110)));
  --sun: light-dark(oklch(from var(--color-accent-solid) 0.96 calc(c * 0.35) calc(h + 130)), oklch(from var(--color-accent-solid) 0.8 calc(c * 0.35) calc(h + 130)));
  --halo: light-dark(oklch(from var(--color-accent-solid) 0.96 calc(c * 0.35) calc(h + 130) / 0.45), oklch(from var(--color-accent-solid) 0.8 calc(c * 0.35) calc(h + 130) / 0.3));
  --sea-top: light-dark(oklch(from var(--color-accent-solid) 0.46 calc(c * 0.3) calc(h + 10)), oklch(from var(--color-accent-solid) 0.26 calc(c * 0.25) calc(h + 10)));
  --sea-low: light-dark(oklch(from var(--color-accent-solid) 0.3 calc(c * 0.25) h), oklch(from var(--color-accent-solid) 0.18 calc(c * 0.2) h));
  --glint: light-dark(oklch(from var(--color-accent-solid) 0.9 calc(c * 0.4) calc(h + 120) / 0.7), oklch(from var(--color-accent-solid) 0.72 calc(c * 0.35) calc(h + 120) / 0.6));
  aspect-ratio: 4 / 5;
  /* Top layer first: the sea hides the sun's lower half, so it sits on the horizon. */
  background:
    radial-gradient(ellipse 18% 1.2% at 68% 66%, var(--glint) 60%, transparent),
    radial-gradient(ellipse 12% 1% at 66% 72%, var(--glint) 50%, transparent),
    linear-gradient(to bottom, transparent 62%, var(--sea-top) 62%, var(--sea-low)),
    radial-gradient(circle at 68% 60%, var(--sun) 0 9%, transparent 9.5%),
    radial-gradient(circle at 68% 62%, var(--halo), transparent 38%),
    linear-gradient(to bottom, var(--sky-top), var(--sky-low) 62%);
  outline: 1px solid var(--color-border-image);
  outline-offset: -1px;
}

/* Fog: two rocks, the far one half gone, on water the color of the air. */
.essay-fog {
  --mist: light-dark(oklch(from var(--color-accent-solid) 0.92 calc(c * 0.05) h), oklch(from var(--color-accent-solid) 0.42 calc(c * 0.06) h));
  --mist-low: light-dark(oklch(from var(--color-accent-solid) 0.8 calc(c * 0.08) h), oklch(from var(--color-accent-solid) 0.3 calc(c * 0.08) h));
  --rock-far: light-dark(oklch(from var(--color-accent-solid) 0.72 calc(c * 0.06) h), oklch(from var(--color-accent-solid) 0.36 calc(c * 0.06) h));
  --rock: light-dark(oklch(from var(--color-accent-solid) 0.36 calc(c * 0.08) h), oklch(from var(--color-accent-solid) 0.16 calc(c * 0.06) h));
  background:
    linear-gradient(to bottom, transparent 74%, var(--mist-low) 74%),
    radial-gradient(ellipse 9% 17% at 24% 76%, var(--rock) 97%, transparent),
    radial-gradient(ellipse 7% 10% at 33% 76%, var(--rock) 97%, transparent),
    radial-gradient(ellipse 5% 5% at 41% 75.5%, var(--rock) 95%, transparent),
    radial-gradient(ellipse 7% 11% at 72% 75%, var(--rock-far) 97%, transparent),
    radial-gradient(ellipse 5% 6% at 79% 75%, var(--rock-far) 95%, transparent),
    linear-gradient(to bottom, var(--mist) 30%, var(--mist-low));
}

/* Rain: a bright gap in the clouds, and its reflection in the wet sand. */
.essay-rain {
  --cloud: light-dark(oklch(from var(--color-accent-solid) 0.42 calc(c * 0.15) h), oklch(from var(--color-accent-solid) 0.24 calc(c * 0.12) h));
  --sand: light-dark(oklch(from var(--color-accent-solid) 0.52 calc(c * 0.18) calc(h + 30)), oklch(from var(--color-accent-solid) 0.28 calc(c * 0.14) calc(h + 30)));
  --gap: light-dark(oklch(from var(--color-accent-solid) 0.95 calc(c * 0.3) calc(h + 120)), oklch(from var(--color-accent-solid) 0.72 calc(c * 0.3) calc(h + 120)));
  background:
    radial-gradient(ellipse 30% 5% at 60% 74%, var(--gap), transparent 70%),
    linear-gradient(to bottom, transparent 56%, var(--sand) 56%, var(--cloud)),
    radial-gradient(ellipse 34% 12% at 60% 26%, var(--gap), transparent 70%),
    linear-gradient(to bottom, var(--cloud), var(--sand) 56%);
}

/* The picture settles while its frame opens: the same timeline and range. */
@keyframes essay-settle { from { scale: 1.15; } }

@media (prefers-reduced-motion: no-preference) {
  .essay-image {
    animation: essay-settle var(--ease-out) both;
    animation-timeline: --scene;
    animation-range: var(--scene-range);
  }
}
```
::

The [scroll reveal pattern](/patterns/scroll-reveal) combines rising cards and this picture reveal in a feature section.

### Play only while in view

`:state(inview)` is set while any part of the scene is in view: inside its scroller and on the screen, so a scene in a scroller that has itself scrolled away is out of view. `inviewchange` fires when that changes. Here a looping level meter pauses as soon as it leaves the view, in CSS, and a script listening for `inviewchange` updates the line above the area. Use the event for work CSS can't do: pausing a video, starting a fetch, counting an impression.

::demo{title="Live" height="400"}
```html
<p class="live-status">The meter starts when the card is on screen.</p>
<scroll-area class="live-feed" aria-label="Tonight on air">
  <ol class="live-list">
    <li><time>18:00</time><span>Evening news, then the weather</span></li>
    <li><time>18:30</time><span>The week in science</span></li>
    <li><time>19:15</time><span>Listener letters</span></li>
    <li><time>20:00</time><span>Concert hour: strings from the city hall</span></li>
    <li><time>21:00</time><span>Book of the week, read by the author</span></li>
    <li><time>21:30</time><span>The quiz, with two new teams</span></li>
    <li>
      <scroll-scene class="live" id="live-card">
        <div class="live-meter" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span></div>
        <div>
          <strong>On air · 22:00</strong>
          <p>The late show, with music until two.</p>
        </div>
      </scroll-scene>
    </li>
    <li><time>02:00</time><span>The shipping forecast</span></li>
    <li><time>02:15</time><span>Quiet music until six</span></li>
    <li><time>06:00</time><span>Morning news</span></li>
  </ol>
</scroll-area>
```
```css
.live-status { margin: 0 auto var(--space-3); inline-size: min(100%, 30rem); color: var(--color-text-secondary); font-size: var(--text-caption); }

.live-feed {
  block-size: 16rem;
  inline-size: min(100%, 30rem);
  margin-inline: auto;
  border-radius: var(--radius-2xl);
  background: var(--color-bg-surface);
  box-shadow: var(--shadow-border), var(--shadow-2);
}

.live-list { margin: 0; padding: var(--space-2) var(--space-5); list-style: none; }

.live-list > li {
  display: flex;
  gap: var(--space-4);
  align-items: baseline;
  padding-block: var(--space-3);
  border-block-end: 1px solid var(--color-border-separator);
}

.live-list > li:last-child { border-block-end: 0; }
.live-list > li:has(.live) { display: block; }

.live-list time {
  flex: none;
  inline-size: 3rem;
  color: var(--color-text-secondary);
  font-size: var(--text-caption);
  font-variant-numeric: tabular-nums;
}

.live {
  display: flex;
  gap: var(--space-4);
  align-items: center;
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-xl);
  background: var(--color-accent-subtle-bg);
}

.live p { margin: 0; color: var(--color-text-secondary); font-size: var(--text-caption); }

.live-meter { display: flex; gap: 3px; align-items: end; block-size: 2rem; }

.live-meter span {
  inline-size: 4px;
  block-size: 100%;
  border-radius: var(--radius-full);
  background: var(--color-accent-solid);
  transform-origin: bottom;
  animation: live-level 900ms ease-in-out infinite alternate;
}

.live-meter span:nth-child(2) { animation-delay: -300ms; }
.live-meter span:nth-child(3) { animation-delay: -600ms; }
.live-meter span:nth-child(4) { animation-delay: -150ms; }
.live-meter span:nth-child(5) { animation-delay: -450ms; }

@keyframes live-level { from { scale: 1 0.25; } }

/* Out of view, nothing runs. */
.live:not(:state(inview)) .live-meter span { animation-play-state: paused; }

@media (prefers-reduced-motion: reduce) {
  .live-meter span { animation: none; scale: 1 0.6; }
}
```
```js
const status = document.querySelector('.live-status')
document.querySelector('#live-card').addEventListener('inviewchange', (event) => {
  status.textContent = event.detail.inView ? 'The meter is running.' : 'The meter is paused out of view.'
})
```
::

The meter has a real duration, so the element leaves it on its own clock: only animations without one (or bound to `--scene`) are scroll-driven.

### In a framework

The scene is a plain element, so frameworks render it as they render any HTML. Listen for `inviewchange` like a native event, and set `range` and `once` as attributes or properties.

::tabs{sync="framework"}
```vue [Vue]
<scroll-scene range="entry 0% cover 40%" once @inviewchange="(event) => (visible = event.detail.inView)">
  <article class="card" data-scene="rise">…</article>
</scroll-scene>
```
```tsx [React]
<scroll-scene range="entry 0% cover 40%" once oninviewchange={(event) => setVisible(event.detail.inView)}>
  <article className="card" data-scene="rise">…</article>
</scroll-scene>
```
::

## API

::api{tag="scroll-scene"}
::

## Styling

| State | When |
| --- | --- |
| `:state(inview)` | any part of the scene is in view: inside its scroller (within its `scroll-padding`) and on the screen |
| `:state(before)` | the scene hasn't reached its range yet |
| `:state(after)` | the scene has passed the end of its range |
| `:state(entered)` | the range has completed; it stays until the scene is before its range again, or for good with `once` |
| `:state(reduced)` | the person prefers reduced motion |

Inside the range the scene is neither `before` nor `after`: `scroll-scene:not(:state(before), :state(after))`.

| Name | What |
| --- | --- |
| `--scene` | the view timeline: the scene's progress through its scroller, on its `axis` |
| `--scene-range` | the scene's `range`, in full (`entry 0% cover 40%`), for `animation-range: var(--scene-range)`; it inherits |
| `--scene-progress` | with `progress-var` only: 0 to 1 through the range, on the scene; registered with `inherits: false`, so ask for it with `--scene-progress: inherit` on the children that read it |

### Effects in the skin

The default skin ships a few effects. Set `data-scene` on any element inside a scene; each runs on `--scene`. Entrances (`rise`, `fade`, `scale`, `clip`) run on the scene's `range` when it sets one, and otherwise on `entry 0% cover 40%`, so they settle while the content is still low on the screen and it's still and sharp by the time you read it. `parallax` spans the whole cover range; `progress` follows the scene's range.

| `data-scene` | Effect | Under reduced motion |
| --- | --- | --- |
| `rise` | fades in and rises into place, from a slight blur | fades in |
| `fade` | fades in | fades in |
| `scale` | fades in from `--enter-scale` | fades in |
| `clip` | wipes open downward from its top edge (it clips outer shadows) | fades in |
| `parallax` | drifts against the scroll across the whole cover range; sideways in an `inline` or `x` scene | stays still |
| `progress` | a bar that fills along the range | keeps filling: it reports where you are |

Tune them on the effect, the scene or any ancestor:

| Property | Default | What |
| --- | --- | --- |
| `--scroll-scene-distance-override` | `var(--space-6)` | how far `rise` travels |
| `--scroll-scene-blur-override` | `4px` | the blur `rise` starts from; `0px` turns it off |
| `--scroll-scene-depth-override` | `12%` | how far `parallax` drifts each way, as a share of the layer |
| `--scroll-scene-bar-size-override` | `3px` | the progress bar's thickness |
| `--scroll-scene-bar-color-override` | `var(--color-accent-solid)` | the progress bar's color |
| `--scroll-scene-reveal-range-override` | `entry 0% cover 40%` | where entrances run in a scene without `range` |

### Your own effects

- **Put them under `@media (prefers-reduced-motion: no-preference)`,** and give `reduce` a fade or nothing. Entrances ease out (`var(--ease-out)`), so most of the change lands early; drift, progress and exits stay `linear`, because they follow the finger, or the element leaving.
- **End entrances early.** An entrance on the whole `cover` range only settles when the content has left the screen. Give the scene a range such as `entry 0% cover 40%`.
- **Animate `transform`, `translate`, `scale`, `rotate`, `opacity`, `filter` and `clip-path`.** The first ones run on the compositor where timelines are native; layout properties would restyle and lay out the page on every frame.
- **An effect's own range** goes in `animation-range`, and again in `--animation-range` for browsers where `animation-range` doesn't parse (Firefox). The fallback reads it there; without it, it uses the scene's range. Like any custom property, `--animation-range` inherits: set it on the animated element itself, and reset it with `initial` on descendants that animate on the scene's range.
- **`view()` works too.** An animation on `view()` inside a scene follows its own element, natively and in the fallback. Mark it with `--animation-timeline: view()` for the fallback; otherwise, without a duration, it follows the scene.

::callout{tone="info" title="Which animations the fallback scrubs"}
Where scroll-driven animations are missing, the element scrubs the CSS animations of the scene and its descendants that are bound to the scroll: those that name `--scene` or `view()` (in `animation-timeline`, or in `--animation-timeline` where that doesn't parse), and those with no duration at all. An animation with a duration, like the meter above, keeps its clock, and one bound to another timeline, like a scroll area's `--scroll`, is left to its owner. A scene inside another scene scrubs its own.
::

## Accessibility

::keyboard-map
---
keys:
  - keys: [Space, PageDown]
    action: Scrolls down by about a screen. Effects follow keyboard scrolling exactly as they follow a finger or a wheel.
  - keys: [ArrowUp, ArrowDown]
    action: Scrolls a little at a time.
  - keys: [Home, End]
    action: Jumps to the start or the end. Scenes passed on the way are `entered`, and `once` keeps them revealed.
  - keys: [Tab]
    action: Moves focus through the scene's content in reading order. The scene itself never takes focus.
---
::

- **A scene has no role.** It adds nothing to the accessibility tree: headings, links and images inside keep their own semantics and their reading order.
- **Nothing is hidden from assistive technology.** Effects only change how content looks while it scrolls. Content that is still transparent is read, and focus can reach it; a link that takes focus scrolls into view, which moves the effect along.
- **Content never waits for script.** Before the element loads, and in browsers without scroll-driven animations until it does, effects rest at their end, so content stays visible. The skin declares the same timeline before the element is defined, so native effects are right from the first frame.
- **Reduced motion** ([WCAG 2.3.3](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)): the skin's movement becomes a fade, parallax stops, and progress bars keep filling. Do the same in your own effects. `:state(reduced)` reads the preference from the scene.
- **Keep parallax gentle.** Large layers moving at different speeds can make people feel sick, even without a reduced-motion setting. Keep the drift small and the text still.
- **Don't reveal what people need to read first.** A form, an error or the page's main action should be there at once, not after a scroll.

## Platform

::tiers{tag="scroll-scene"}
::

Chromium and Safari 26 run `--scene` natively, on the compositor. In Firefox, where scroll-driven animations are still behind a flag, the element pauses the same CSS animations and sets their time from the scroll position on every frame, in the frame the scroll lands in. Named ranges follow the specification, for subjects smaller and larger than the scroller, and `scroll-padding` counts as the scroller's inset, as the default `view-timeline-inset: auto` does. With `source`, the element scrubs in every browser, because native view timelines always follow the nearest scroller. Positions come from layout, not from the painted box, so an effect that moves its own element doesn't change its progress, as with native timelines. Vertical writing modes aren't supported yet.

## Patterns

::card-grid
:link-card{title="Scroll reveal" to="/patterns/scroll-reveal" icon="sparkle" description="A feature section whose heading, cards and picture rise into place, once."}
:link-card{title="Parallax hero" to="/patterns/parallax-hero" icon="layers" description="An opening scene whose layers drift at different speeds as you scroll past."}
:link-card{title="Reading progress" to="/patterns/reading-progress" icon="book" description="A bar that stays at the top of an article and fills as you read."}
::

::pattern-grid{category="scroll"}
::
