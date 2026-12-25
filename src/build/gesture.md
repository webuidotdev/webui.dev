---
title: Your own gesture
summary: Hold, follow and throw: three functions under every pattern here.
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
  import { drag } from 'webui.dev/build/gesture'

  const reel = document.getElementById('photos')
  const stops = () => [...reel.children].map((item) => item.offsetLeft - reel.offsetLeft - 16)
  drag(reel, stops)
</script>
```

## drag

Lets a mouse throw what a finger already can. The sheet, the swipe row and the toast use it.

| Argument   |                                                              |
| ---------- | ------------------------------------------------------------ |
| `scroller` | An element with `scroll-snap-type`                           |
| `stops`    | A function that returns the scroll offsets where it may rest |
| `signal`   | Stops it                                                     |

Touch, pens and trackpads scroll natively, so it leaves them alone. A drag ends with a throw to the nearest stop, and the click after it is not a press.

## hold

Hold still, slide and let go, as one gesture. The menus, the steppers and the selection use it.

```js
import { hold } from 'webui.dev/build/gesture'

hold(photo, {
  wait: 450,
  start: (event) => photo.classList.add('lifted'),
  move: (event) => follow(event.clientX, event.clientY),
  end: (event) => photo.classList.remove('lifted'),
  cancel: () => photo.classList.remove('lifted'),
}, signal)
```

A finger that moves before the time is up scrolls the page, and nothing starts. After `start` the page stays where it is until the finger lifts, and the click that follows is not a press.

## follow

`follow(event, { move, end, cancel }, signal)` takes a `pointerdown` and listens to that one pointer until it lifts. Escape and a scroll of the browser call `cancel`.
