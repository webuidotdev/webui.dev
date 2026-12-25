---
group: Look
title: Layout
summary: Five ways to place things. How much space is one CSS property, not another class.
platform: flexbox, grid, scroll snap, scroll markers
knobs: gap 0 3 0.25 rem 0.75; --min 6 24 1 rem 10
---

```html demo
<div class="grid" style="--min: 10rem">
  <div class="card">Kyoto</div>
  <div class="card">Osaka</div>
  <div class="card">Nara</div>
  <div class="card">Kobe</div>
  <div class="card">Himeji</div>
</div>
```

| Class    | Places its children                                           |
| -------- | ------------------------------------------------------------- |
| `stack`  | One under another                                             |
| `row`    | Side by side, wrapping                                        |
| `grid`   | In as many equal columns as fit, none narrower than `--min`   |
| `center` | In a centered column, clear of the screen edges and the notch |
| `reel`   | In a row you swipe, snapping to items as wide as `--min`      |

On a child, `grow` takes the space that is left and `end` moves it to the far side.

The rest is plain CSS, there is nothing of ours to learn: `style="gap: 2rem; max-inline-size: 40rem"`.

## Reel

```html demo
<div class="stack">
  <div class="reel dots" id="towns" style="--min: 14rem" tabindex="0" role="region" aria-label="Towns">
    <div class="card">Onomichi<br><span class="muted">Temple walk, cats</span></div>
    <div class="card">Takamatsu<br><span class="muted">Udon, a garden</span></div>
    <div class="card">Matsuyama<br><span class="muted">Old baths</span></div>
    <div class="card">Kochi<br><span class="muted">Sunday market</span></div>
  </div>
  <div class="row">
    <button class="icon" command="--previous" commandfor="towns" aria-label="Previous">←</button>
    <button class="icon" command="--next" commandfor="towns" aria-label="Next">→</button>
  </div>
</div>
```

A finger, a trackpad and a wheel scroll it natively. `dots` adds markers the browser makes itself, for now in Chromium.
