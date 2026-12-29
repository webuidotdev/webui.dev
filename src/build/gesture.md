---
title: Your own gesture
summary: Hold, follow, drag and glide: four functions under every pattern here.
for: A move of your own
is: hold(), drag(), glide()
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

Lets a mouse or a pen throw what a finger already can. The drawer, the swipe row and the toast use it.

| Argument   |                                                              |
| ---------- | ------------------------------------------------------------ |
| `scroller` | An element with `scroll-snap-type`                           |
| `stops`    | A function that returns the scroll offsets where it may rest |
| `signal`   | Stops it                                                     |

Touch and trackpads scroll natively, so it leaves them alone until the end of the way. Where the browser scrolls with a pen too, it gives way. A drag ends with a throw to the nearest stop, and the click after it is not a press. Give the scroller `cursor: grab` and dragging it never selects text.

Pulled past its bottom by a mouse, a wheel or a trackpad, a vertical scroller gives way less and less and springs back. It gets that distance as `--pull`, so give what lies at the bottom a `margin-block-end: var(--pull, 0)`. While it is pulled, the scroller is higher than it was: `bottomOf(scroller)` still tells where it ended. Give the scroller `overscroll-behavior: none` too. The browser's own bounce moves the finished picture, so under a panel at the bottom it shows the page.

## glide

`glide(scroller, to, { speed })` takes a scroller to an offset on a spring and ends with `scrollend`. Every browser has its own smooth scrolling, and this one is the same in all of them. It keeps the speed of a throw, and a touch or a drag catches it on the way. With `jump` it is there at once.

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
