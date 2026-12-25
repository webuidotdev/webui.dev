---
title: Layout
summary: Four ways to place things. How much space is one CSS property, not another class.
for: Put things side by side or in a stack
is: class="row"
also: grid, stack, row, columns, container
platform: flexbox, grid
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

On a child, `grow` takes the space that is left and `end` moves it to the far side.

A row you swipe through is a [reel](/swipe/reel).

The rest is plain CSS, there is nothing of ours to learn: `style="gap: 2rem; max-inline-size: 40rem"`.
