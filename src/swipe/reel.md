---
title: Reel
summary: A row of things you swipe through. One more word in the class says what else moves it: tabs, dots or arrows.
for: Look through many things in one row, or switch between views of one
is: class="reel tabs"
also: tabs, carousel, slider, gallery, pager
platform: scroll snap, scroll markers, scroll-driven animations
touch: Swipe, or tap a tab
cursor: Click a tab, or scroll with two fingers
keyboard: Arrows
default: The row alone, moved by a hand
values: `tabs`, or `dots`, `arrows` or both
yours: `--min: 18rem`, how wide an item is
clash: `tabs` with `dots` or `arrows`
knobs: --min 8 24 1 rem 14
---

```html demo
<div class="stack">
  <div class="reel dots" id="towns" style="--min: 14rem" tabindex="0" role="region" aria-roledescription="carousel" aria-label="Towns">
    <div class="card" role="group" aria-roledescription="slide" aria-label="1 of 4">Onomichi<br><span class="muted">Temple walk, cats</span></div>
    <div class="card" role="group" aria-roledescription="slide" aria-label="2 of 4">Takamatsu<br><span class="muted">Udon, a garden</span></div>
    <div class="card" role="group" aria-roledescription="slide" aria-label="3 of 4">Matsuyama<br><span class="muted">Old baths</span></div>
    <div class="card" role="group" aria-roledescription="slide" aria-label="4 of 4">Kochi<br><span class="muted">Sunday market</span></div>
  </div>
  <div class="row">
    <button class="icon" command="--previous" commandfor="towns" aria-label="Previous">←</button>
    <button class="icon" command="--next" commandfor="towns" aria-label="Next">→</button>
  </div>
</div>
```

| Class | What moves it |
| --- | --- |
| `reel` | A finger, two fingers on a trackpad, arrow keys |
| `reel tabs` | And the names of its items. One item at a time, as high as it is |
| `reel dots` | And a dot for each item |
| `reel arrows` | And an arrow at each side |

The browser draws the tabs, the dots and the arrows, in Chrome and Edge. In Safari and Firefox a small script puts real buttons in their place.

## Tabs

```html demo
<div style="max-inline-size: 30rem">
  <div class="reel tabs" aria-label="Route">
    <div class="card" aria-label="Boats">Every hour from 6:10 to 20:25.</div>
    <div class="card" aria-label="Prices">¥300 for adults, ¥150 for children. A bicycle is ¥300 more.</div>
    <div class="card" id="map" aria-label="Map"><p>Uno Port, pier 2. <a href="#">Show the way</a></p></div>
  </div>
</div>
```

The `aria-label` of an item is the name on its tab. What is open is where the row has scrolled to, so there is nothing to keep in sync:

| | |
| --- | --- |
| Open one from HTML | `<button command="--scroll-into-view" commandfor="map">` |
| Open one from a script | `map.scrollIntoView({ block: 'nearest' })` |
| Know that it changed | `scrollsnapchange` on the row, `event.snapTargetInline` is the open item |

A name is text. For a picture or a counter in it leave out `tabs` and write your own row of buttons with that command.

## Arrows

```html demo
<div>
  <div class="reel arrows" style="--min: 12rem; --back: 'Back'; --forward: 'Forward'" tabindex="0" role="region" aria-label="Ferries">
    <div class="card">Uno<br><span class="muted">Every hour</span></div>
    <div class="card">Naoshima<br><span class="muted">Yellow pumpkin</span></div>
    <div class="card">Teshima<br><span class="muted">Rice terraces</span></div>
    <div class="card">Inujima<br><span class="muted">Copper works</span></div>
    <div class="card">Shodoshima<br><span class="muted">Olive hills</span></div>
  </div>
</div>
```

| | |
| --- | --- |
| `--min` | How wide an item is. It leaves room for a glimpse of the next one. Tabs always fill the row |
| `--back: 'Back'` `--forward: 'Forward'` | What a screen reader says for the arrows, in your language |
| `--previous` `--next` | [Commands](/press/command) for buttons of your own |

The names and the dots are a box beside the row, so give them one parent, such as a `<div>` or a `stack`.

A reel with nothing to focus inside needs `tabindex="0"` and a name. To let a mouse throw it too, add [`drag()`](/build/gesture). `aria-roledescription` and the number of each item are what a screen reader says, so write them in the language of the page.
