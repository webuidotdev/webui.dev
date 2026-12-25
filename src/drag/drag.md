---
group: Swipe
title: Drag
summary: Lets a mouse throw what a finger already can. The sheet, the swipe row and the toast use it.
platform: pointer events, scroll snap
---

```html demo
<div class="reel" id="photos" style="--min: 12rem; inline-size: 100%" tabindex="0" role="region" aria-label="Photos">
  <div class="card">Drag me</div>
  <div class="card">or throw me</div>
  <div class="card">with a mouse</div>
  <div class="card">A finger</div>
  <div class="card">needs no script</div>
</div>

<script type="module">
  import { drag } from 'webui.dev/drag'

  const reel = document.getElementById('photos')
  const stops = () => [...reel.children].map((item) => item.offsetLeft - reel.offsetLeft - 16)
  drag(reel, stops)
</script>
```

| Argument   |                                                              |
| ---------- | ------------------------------------------------------------ |
| `scroller` | An element with `scroll-snap-type`                           |
| `stops`    | A function that returns the scroll offsets where it may rest |
| `signal`   | Stops it                                                     |

Touch, pens and trackpads scroll natively, so it leaves them alone. A drag ends with a throw to the nearest stop, and the click after it is not a press.
