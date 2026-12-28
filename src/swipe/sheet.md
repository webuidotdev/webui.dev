---
title: Sheet
summary: More about one thing, without leaving the page. On a phone it comes from below and follows the finger, on a wide screen it is at its button.
for: Show more without leaving the page
is: <swipe-sheet>
also: drawer, bottom sheet, modal, sidebar
platform: scroll snap, popover, dialog, anchor positioning, scroll-driven animations, style queries
touch: Pull it
cursor: Drag, scroll, or click outside
keyboard: Escape closes
---

```html demo
<div class="card stack" style="max-inline-size: 22rem">
  <div class="row">
    <span class="grow"><strong>Uno to Naoshima</strong><br><small class="muted">Two seats at 9:22</small></span>
    <button class="icon plain" commandfor="side-menu" command="show-popover" aria-label="Menu">☰</button>
  </div>
  <div class="row">
    <button class="solid grow" commandfor="ticket" command="show-popover">Ticket</button>
    <button commandfor="trip-sheet" command="show-popover">Plan</button>
    <button commandfor="pay" command="show-modal">Pay</button>
  </div>
</div>

<swipe-sheet id="ticket" popover>
  <h2>Ticket 2041</h2>
  <p class="muted">From below on a phone, at its button on a wide screen.</p>
  <button class="solid" commandfor="ticket" command="hide-popover">Done</button>
</swipe-sheet>

<swipe-sheet id="trip-sheet" popover style="--sheet-side: bottom; --sheet-detents: 45% 100%">
  <h2>Uno to Naoshima</h2>
  <p class="muted">Pull the sheet up for the whole plan, or down to close it.</p>
  <ul class="list">
    <li>9:22 leaves Uno</li>
    <li>9:42 arrives at Miyanoura</li>
    <li>10:00 bus to the museum</li>
  </ul>
  <button class="solid" commandfor="trip-sheet" command="--detent" value="100%">Whole plan</button>
  <button commandfor="trip-sheet" command="hide-popover">Done</button>
</swipe-sheet>

<swipe-sheet id="side-menu" popover style="--sheet-side: start">
  <h2>Ferries</h2>
  <ul class="list">
    <li><a href="#">Routes</a></li>
    <li><a href="#">Tickets</a></li>
    <li><a href="#">Help</a></li>
  </ul>
</swipe-sheet>

<dialog id="pay">
  <swipe-sheet>
    <h2>Pay ¥600</h2>
    <p class="muted">The page waits, because this sheet is in a dialog.</p>
    <button class="solid" commandfor="pay" command="close" value="paid" autofocus>Pay</button>
  </swipe-sheet>
</dialog>
```

| Markup                 | When                                       |
| ---------------------- | ------------------------------------------ |
| `<swipe-sheet popover>` | The page can wait or not, the user decides |
| `<dialog><swipe-sheet>` | The page must wait for an answer           |

## Every screen gets its own place

| Markup                  | On a phone | From `40rem` on                                              |
| ----------------------- | ---------- | ------------------------------------------------------------ |
| `<swipe-sheet popover>` | `bottom`   | `near`, at the button that opened it. No button, no place: then `center` |
| `<dialog><swipe-sheet>` | `bottom`   | `center`                                                     |

A thumb reaches the bottom of a phone, and a cursor is already at the button. You write nothing for that. When the window changes, an open sheet moves.

| Property          | Values                                              |                         |
| ----------------- | --------------------------------------------------- | ----------------------- |
| `--sheet-side`    | `bottom` `top` `start` `end` `near` `center`        | Where it is             |
| `--sheet-detents` | `content`, or heights: `45% 100%`                   | Where it stops          |
| `--sheet-size`    | `40rem`, at a side `20rem`, at a button `24rem`     | How wide it may be      |
| `--sheet-scrim`   | a color                                             | The shade over the page |

Your own value wins on every screen. `--sheet-side: bottom` keeps it below, and a media query makes it a drawer on a desktop:

```css
@media (min-width: 60rem) {
  #trip-sheet {
    --sheet-side: end;
  }
}
```

Stops are for `bottom` and `top`. Anywhere else the sheet is as tall as what is in it, so `--detent` does nothing there.

|          |                                                                                       |
| -------- | ------------------------------------------------------------------------------------- |
| Commands | `--detent` with `value="100%"`. `close`, `hide-popover` and Escape slide it out first |
| Event    | `detentchange`, `detail.detent`                                                       |
| States   | `:state(expanded)`, `:state(near)`, `:state(center)`                                                                    |
| Parts    | `panel`, `handle`, `track`, `space`                                                   |

The gesture is the browser's own scrolling, so it follows the finger even when the page is busy.
