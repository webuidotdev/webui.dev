---
title: Progress
summary: How far, how full, or just wait. The numbers stay in HTML.
for: Show how long to wait
is: <progress>
also: spinner, loader, skeleton
platform: progress, meter, typed attr(), conic-gradient()
---

```html demo
<div class="stack" style="gap: 1.25rem; max-inline-size: 24rem">
  <label class="stack" style="gap: 0.5rem">Uploading 7 of 10 photos <progress value="0.7"></progress></label>
  <label class="stack" style="gap: 0.5rem">Looking for boats <progress></progress></label>
  <div class="row"><progress class="ring" value="0.4" aria-label="Storage"></progress> 4 of 10 GB used</div>
  <div class="row" inert>
    <span class="avatar skeleton"></span><span class="skeleton grow">Maya Chen, see you at the gate</span>
  </div>
</div>
```

| Markup                                    | For                                                          |
| ----------------------------------------- | ------------------------------------------------------------ |
| `<progress value>`                        | A task with an end. Without `value` it just moves            |
| `<progress class="ring">`                 | The same, round. `--size` sets the diameter                  |
| `<meter>`                                 | An amount, such as storage                                   |
| `class="skeleton"`                        | The shape of what is loading. The text inside keeps its size, and `inert` keeps it from being read |
| `aria-busy="true"` on a [button](/press/button) | The wait after a press                                       |
