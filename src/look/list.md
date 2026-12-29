---
title: List
summary: Rows with a thumb-sized target. The row is a link, a label or plain content.
for: Go through rows
is: <ul class="card">
platform: interpolate-size, allow-discrete transitions
---

```html demo
<ul class="card" style="max-inline-size: 26rem">
  <li>
    <a href="#">
      <span class="avatar">MC</span>
      <span class="grow">Maya Chen<br><small class="muted">See you at the gate</small></span>
      <small class="muted">9:24</small>
    </a>
  </li>
  <li>
    <a href="#">
      <span class="avatar success">LP</span>
      <span class="grow">Leo Park<br><small class="muted">Slides for Monday</small></span>
      <small class="muted">8:02</small>
    </a>
  </li>
  <li>
    <label><input type="checkbox" checked> <span class="grow">Mute this list</span></label>
  </li>
</ul>
```

A [card](/look/card) around rows. A row with the `hidden` attribute folds away. [Swipe actions](/swipe/actions), [sorting](/drag/sort) and [hold to select](/hold/select) work inside it.
