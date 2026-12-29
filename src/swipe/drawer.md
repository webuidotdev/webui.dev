---
title: Drawer
summary: A dialog that comes from the edge. You pull it with a finger, throw it with a mouse, and it stops where you say.
for: Show more without leaving the page
is: <dialog class="drawer">
also: sheet, bottom sheet, modal, sidebar
platform: dialog, popover, scroll snap, scroll-driven animations, anchor positioning
touch: Pull it
cursor: Drag, scroll, or click outside
keyboard: Escape closes
default: From below on a phone. On a wide screen a dialog is in the middle, a popover at its button
values: `start` or `end`: from that side, on any screen
yours: `--drawer-stop: 11rem 24rem`, one stop or several on its way up; `--drawer-size: 20rem`, how wide it is at a side
clash: `start` with `end`; `--drawer-stop` with a side, where there is only one stop
---

```html demo
<div class="card stack" style="max-inline-size: 22rem">
  <div class="row">
    <span class="grow"><strong>Uno to Naoshima</strong><br><small class="muted">Two seats at 9:22</small></span>
    <button class="icon plain" commandfor="side-menu" command="show-modal" aria-label="Menu">☰</button>
  </div>
  <div class="row">
    <button class="solid grow" commandfor="trip" command="show-popover">Trip details</button>
    <button commandfor="pay" command="show-modal">Pay</button>
  </div>
</div>

<div id="trip" popover class="drawer" style="--drawer-stop: 13rem">
  <h2>Uno to Naoshima</h2>
  <p class="muted">Pull it up for the whole plan, or down to close it.</p>
  <button class="solid" commandfor="trip" command="--next-stop">Whole plan</button>
  <ul class="card">
    <li>9:22 leaves Uno</li>
    <li>9:42 arrives at Miyanoura</li>
    <li>10:00 bus to the museum</li>
  </ul>
</div>

<dialog id="side-menu" class="drawer start" closedby="any">
  <h2>Ferries</h2>
  <ul class="card">
    <li><a href="#">Routes</a></li>
    <li><a href="#">Tickets</a></li>
    <li><a href="#">Help</a></li>
  </ul>
</dialog>

<dialog id="pay" class="drawer" closedby="any">
  <form method="dialog" class="stack">
    <h2>Pay ¥600?</h2>
    <p class="muted">The page waits for your answer.</p>
    <button class="solid" value="paid" autofocus>Pay</button>
    <button>Not now</button>
  </form>
</dialog>
```

Everything a [dialog](/press/dialog) can do stays the browser's, and the class adds the way in and out:

| | |
| --- | --- |
| `<dialog class="drawer">` | The page waits. Open it with `command="show-modal"` |
| `<div popover class="drawer">` | The page goes on. Open it with `command="toggle-popover"` |
| `closedby="any"` | A press beside it closes it too. `none` leaves only your buttons |
| `returnValue` | The `value` of the button that closed it |
| `--next-stop` | Command for a button: on to the next stop, and from the last one back |
| `--drawer-progress` | From 0 to 1 while it comes in. To use it on something inside write `--drawer-progress: inherit` there |

A pull down is one more way to close it, the same as Escape: the dialog gets `cancel`, and `preventDefault()` keeps it open.

Without a script it is a plain dialog. The gesture is the browser's own scrolling, so it follows the finger even when the page is busy.
