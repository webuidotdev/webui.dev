---
title: View stack
description: A navigation stack for your own views, with push and pop transitions, a zoom out of the button you tapped, an edge swipe to go back, large titles that collapse into the bar and optional history entries.
tag: view-stack
category: Navigation
wave: Lab
status: experimental
apg: https://www.w3.org/WAI/ARIA/apg/patterns/landmarks/examples/region.html
---

`<view-stack>` turns a set of sections into a navigation stack, like the drill-down screens of a phone's settings app. Each child with a `data-view` is a view: one is shown and the others stay `hidden`. A button with `command="--push"` and a `data-view` slides that view in from the inline end; `command="--back"` slides it away again. Focus moves to the new view's heading, and back to the button you came from when you return. On a touch screen you can drag from the start edge (the left edge, or the right edge in right-to-left pages) to peek at the previous view, and let go to go back. The views stay yours: plain HTML, your own markup and your own CSS.

::callout{tone="warning" title="Limited availability"}
The element works in every current browser. Its transitions run as view transitions: element-scoped ones in Chromium 147 and later for views that don't scroll on their own, document ones otherwise, and an instant switch where neither exists. History entries use the Navigation API where it is available (Chromium, Firefox 147, Safari 26.2) and the History API everywhere.
::

::demo{title="Settings" device="phone" padding="0" align="start"}
```html
<view-stack id="settings" class="app">
  <section data-view="settings">
    <div data-part="header"><span data-part="title" aria-hidden="true">Settings</span></div>
    <h2 data-part="large-title">Settings</h2>
    <ul class="group" role="list">
      <li><button type="button" class="row" commandfor="settings" command="--push" data-view="wifi">
        <span class="icon" data-tone="info"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 8.8a15 15 0 0 1 20 0M5 12.4a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1" fill="currentColor"/></svg></span>
        <span class="label">Wi-Fi</span><span class="value">Home</span>
      </button></li>
      <li><button type="button" class="row" commandfor="settings" command="--push" data-view="bluetooth">
        <span class="icon" data-tone="accent"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m7 7 10 10-5 5V2l5 5L7 17"/></svg></span>
        <span class="label">Bluetooth</span><span class="value">On</span>
      </button></li>
    </ul>
    <ul class="group" role="list">
      <li><button type="button" class="row" commandfor="settings" command="--push" data-view="general">
        <span class="icon" data-tone="neutral"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1"/></svg></span>
        <span class="label">General</span>
      </button></li>
      <li><button type="button" class="row" commandfor="settings" command="--push" data-view="display">
        <span class="icon" data-tone="accent"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg></span>
        <span class="label">Display and brightness</span>
      </button></li>
    </ul>
  </section>

  <section data-view="wifi" hidden>
    <div data-part="header">
      <button type="button" commandfor="settings" command="--back">Settings</button>
      <span data-part="title" aria-hidden="true">Wi-Fi</span>
    </div>
    <h2 data-part="large-title">Wi-Fi</h2>
    <ul class="group" role="list">
      <li><label class="row"><span class="label">Wi-Fi</span><input type="checkbox" role="switch" checked></label></li>
      <li><button type="button" class="row" commandfor="settings" command="--push" data-view="network">
        <span class="label">Home</span><span class="value">Connected</span>
      </button></li>
    </ul>
    <p class="caption" id="wifi-other">Other networks</p>
    <ul class="group" role="list" aria-labelledby="wifi-other">
      <li><button type="button" class="row" commandfor="settings" command="--push" data-view="network"><span class="label">Café Lumen</span></button></li>
      <li><button type="button" class="row" commandfor="settings" command="--push" data-view="network"><span class="label">Office guest</span></button></li>
      <li><button type="button" class="row" commandfor="settings" command="--push" data-view="network"><span class="label">Library</span></button></li>
      <li><button type="button" class="row" commandfor="settings" command="--push" data-view="network"><span class="label">Bakery 5G</span></button></li>
      <li><button type="button" class="row" commandfor="settings" command="--push" data-view="network"><span class="label">Studio</span></button></li>
      <li><button type="button" class="row" commandfor="settings" command="--push" data-view="network"><span class="label">Neighbours</span></button></li>
      <li><button type="button" class="row" commandfor="settings" command="--push" data-view="network"><span class="label">Printer setup</span></button></li>
      <li><button type="button" class="row" commandfor="settings" command="--push" data-view="network"><span class="label">Coworking</span></button></li>
      <li><button type="button" class="row" commandfor="settings" command="--push" data-view="network"><span class="label">Train Wi-Fi</span></button></li>
      <li><button type="button" class="row" commandfor="settings" command="--push" data-view="network"><span class="label">Hotel lobby</span></button></li>
    </ul>
  </section>

  <section data-view="network" hidden>
    <div data-part="header">
      <button type="button" commandfor="settings" command="--back">Wi-Fi</button>
      <h2 data-part="title">Network</h2>
      <button type="button" class="done" commandfor="settings" command="--reset">Done</button>
    </div>
    <ul class="group" role="list" aria-label="Details">
      <li class="row"><span class="label">IP address</span><span class="value">192.168.1.24</span></li>
      <li class="row"><span class="label">Router</span><span class="value">192.168.1.1</span></li>
      <li><label class="row"><span class="label">Auto-join</span><input type="checkbox" role="switch" checked></label></li>
    </ul>
  </section>

  <section data-view="bluetooth" hidden>
    <div data-part="header">
      <button type="button" commandfor="settings" command="--back">Settings</button>
      <span data-part="title" aria-hidden="true">Bluetooth</span>
    </div>
    <h2 data-part="large-title">Bluetooth</h2>
    <ul class="group" role="list" aria-label="Devices">
      <li class="row"><span class="label">Headphones</span><span class="value">Connected</span></li>
      <li class="row"><span class="label">Keyboard</span><span class="value">Not connected</span></li>
    </ul>
  </section>

  <section data-view="general" hidden>
    <div data-part="header">
      <button type="button" commandfor="settings" command="--back">Settings</button>
      <span data-part="title" aria-hidden="true">General</span>
    </div>
    <h2 data-part="large-title">General</h2>
    <ul class="group" role="list">
      <li><button type="button" class="row" commandfor="settings" command="--push" data-view="about"><span class="label">About</span></button></li>
    </ul>
  </section>

  <section data-view="about" hidden>
    <div data-part="header">
      <button type="button" commandfor="settings" command="--back">General</button>
      <h2 data-part="title">About</h2>
    </div>
    <ul class="group" role="list" aria-label="Device">
      <li class="row"><span class="label">Name</span><span class="value">Lena’s phone</span></li>
      <li class="row"><span class="label">Version</span><span class="value">26.1</span></li>
    </ul>
  </section>

  <section data-view="display" hidden>
    <div data-part="header">
      <button type="button" commandfor="settings" command="--back">Settings</button>
      <span data-part="title" aria-hidden="true">Display and brightness</span>
    </div>
    <h2 data-part="large-title">Display and brightness</h2>
    <ul class="group" role="list">
      <li><label class="row"><span class="label">Dark appearance</span><input type="checkbox" role="switch"></label></li>
      <li><label class="row"><span class="label">True tone</span><input type="checkbox" role="switch" checked></label></li>
    </ul>
  </section>
</view-stack>
```
```css
.app {
  --view-stack-bg-override: var(--color-bg-sunken);
  block-size: 100dvh;
}
.app [data-part="header"] { padding-block-start: max(var(--space-1), env(safe-area-inset-top, 0px)); }
.app .done { font-weight: var(--weight-semibold); color: var(--color-accent-text); background: none; box-shadow: none; }

.caption {
  margin: var(--space-4) 0 var(--space-2);
  /* The group's inset plus the row's padding: captions line up with the row labels. */
  padding-inline: calc(var(--space-4) + var(--space-4));
  color: var(--color-text-secondary);
  font-size: var(--text-caption);
  text-transform: uppercase;
  letter-spacing: var(--tracking-caps);
}
.group {
  margin: 0 var(--space-4) var(--space-5);
  padding: 0;
  overflow: clip;
  border: 1px solid transparent;
  border-radius: var(--radius-2xl);
  background: var(--color-bg-surface);
  box-shadow: var(--shadow-border);
  list-style: none;
}
/* Views without a large title: a gap under the bar. */
[data-part="header"] + .group { margin-block-start: var(--space-4); }
.group > li + li { box-shadow: inset 0 1px 0 var(--color-border-separator); }
.row {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  box-sizing: border-box;
  inline-size: 100%;
  min-block-size: var(--control-height-lg);
  padding: var(--space-2) var(--space-4);
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  scale: none;
  color: var(--color-text-primary);
  font: inherit;
  line-height: var(--leading-body);
  text-align: start;
}
button.row, label.row { cursor: pointer; transition: background-color var(--duration-hover) ease; }
button.row:active, label.row:active { background: var(--color-bg-active); }
.row:focus-visible { outline-offset: calc(var(--focus-ring-width) * -1 - 2px); }
.row > span { text-box: normal; }
.label { flex: 1; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.value { color: var(--color-text-secondary); font-variant-numeric: tabular-nums; }
button.row[command="--push"]::after {
  content: "";
  inline-size: 0.5rem;
  block-size: 0.875rem;
  background: var(--color-text-secondary);
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 14'%3E%3Cpath d='m1.5 1.5 5 5.5-5 5.5' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center / contain no-repeat;
}
.icon {
  display: grid;
  place-items: center;
  inline-size: 1.875rem;
  block-size: 1.875rem;
  border-radius: var(--radius-md);
  background: var(--tone-solid);
  color: var(--tone-on-solid);
}
.icon svg { inline-size: 1.125rem; block-size: 1.125rem; }
@media (forced-colors: active) {
  .group { border-color: CanvasText; }
  button.row[command="--push"]::after { background: CanvasText; }
}
```
::

## Anatomy

::anatomy{tag="view-stack"}
```html
<view-stack id="settings">                            <!-- the stack: give it an id for commandfor -->
  <section data-view="settings">                      <!-- a view; the first one shown -->
    <div data-part="header">                          <!-- optional bar, sticky in the skin -->
      <span data-part="title" aria-hidden="true">Settings</span>
    </div>
    <h2 data-part="large-title">Settings</h2>         <!-- optional; collapses into the bar -->
    <button commandfor="settings" command="--push" data-view="wifi">Wi-Fi</button>
  </section>
  <section data-view="wifi" hidden>                   <!-- hidden until it is pushed -->
    <div data-part="header">
      <button commandfor="settings" command="--back">Settings</button>
      <h2 data-part="title">Wi-Fi</h2>                 <!-- no large title: the bar title is the heading -->
    </div>
  </section>
</view-stack>
```
::

- **Views** are the element's children with a `data-view` name, usually `<section>`s. Mark every view but the first `hidden`, so the page shows the right one before the element loads. Give every view a heading: its large title, or the bar's title as an `<h2>` when it has none. A view without a name gets `aria-labelledby` pointing at its first heading, which makes it a named region, and focus lands on that heading after a push.
- **Invokers** are buttons with `commandfor` set to the stack's `id`. `--push` needs a `data-view`. Add `data-transition="zoom"` to grow the view out of the button. `--back` goes back one view, or to the view in its `data-view`. `--reset` goes back to the first view. They work from anywhere on the page, for example a toolbar outside the stack.
- **The bar** (`data-part="header"`) holds the back button at the start, the title in the middle and anything else at the end. Name the back button after the view it returns to; for a view you can reach from several places, name what they have in common ("Plan"). A long back label ends in an ellipsis before it reaches the title.
- **Large titles** (`data-part="large-title"`) scroll with the content. Once one passes under the bar, the bar turns to glass and the small title fades in. Mark the small title `aria-hidden="true"` when the view has a large title, so screen readers don't hear the name twice.
- **Deep links.** Set `view="network"` on the stack to open on a view. The element reads the path to it from the `--push` buttons inside the views, so back still returns through Wi-Fi to Settings.

## Examples

### Zoom from a tile

With `data-transition="zoom"` on the invoker, the view grows out of the tile you tapped and shrinks back into it when you go back, while the grid behind it recedes. Use it where the tile *is* the thing you open, like an album or a document.

::demo{title="Albums" device="phone" scheme="dark" padding="0" align="start"}
```html
<view-stack id="albums" class="app">
  <section data-view="grid">
    <div data-part="header"><span data-part="title" aria-hidden="true">Albums</span></div>
    <h2 data-part="large-title">Albums</h2>
    <ul class="tiles" role="list">
      <li><button type="button" class="tile" data-tone="info" commandfor="albums" command="--push" data-view="coast" data-transition="zoom"><span class="name">Coast</span><span class="count">42 photos</span></button></li>
      <li><button type="button" class="tile" data-tone="success" commandfor="albums" command="--push" data-view="forest" data-transition="zoom"><span class="name">Forest</span><span class="count">18 photos</span></button></li>
      <li><button type="button" class="tile" data-tone="accent" commandfor="albums" command="--push" data-view="desert" data-transition="zoom"><span class="name">Desert</span><span class="count">27 photos</span></button></li>
      <li><button type="button" class="tile" data-tone="neutral" commandfor="albums" command="--push" data-view="city" data-transition="zoom"><span class="name">City lights</span><span class="count">64 photos</span></button></li>
    </ul>
  </section>
  <section data-view="coast" hidden>
    <div data-part="header"><button type="button" commandfor="albums" command="--back">Albums</button><span data-part="title" aria-hidden="true">Coast</span></div>
    <div class="hero" data-tone="info"><h2 data-part="large-title">Coast</h2><p>42 photos · Since May</p></div>
    <ul class="photos" role="list" aria-label="Photos"><li data-tone="info"></li><li data-tone="accent"></li><li data-tone="info"></li><li data-tone="success"></li><li data-tone="info"></li><li data-tone="accent"></li></ul>
  </section>
  <section data-view="forest" hidden>
    <div data-part="header"><button type="button" commandfor="albums" command="--back">Albums</button><span data-part="title" aria-hidden="true">Forest</span></div>
    <div class="hero" data-tone="success"><h2 data-part="large-title">Forest</h2><p>18 photos · Since March</p></div>
    <ul class="photos" role="list" aria-label="Photos"><li data-tone="success"></li><li data-tone="info"></li><li data-tone="success"></li><li data-tone="success"></li></ul>
  </section>
  <section data-view="desert" hidden>
    <div data-part="header"><button type="button" commandfor="albums" command="--back">Albums</button><span data-part="title" aria-hidden="true">Desert</span></div>
    <div class="hero" data-tone="accent"><h2 data-part="large-title">Desert</h2><p>27 photos · Since January</p></div>
    <ul class="photos" role="list" aria-label="Photos"><li data-tone="accent"></li><li data-tone="info"></li><li data-tone="accent"></li></ul>
  </section>
  <section data-view="city" hidden>
    <div data-part="header"><button type="button" commandfor="albums" command="--back">Albums</button><span data-part="title" aria-hidden="true">City lights</span></div>
    <div class="hero" data-tone="neutral"><h2 data-part="large-title">City lights</h2><p>64 photos · Since 2024</p></div>
    <ul class="photos" role="list" aria-label="Photos"><li data-tone="accent"></li><li data-tone="info"></li><li data-tone="accent"></li><li data-tone="success"></li><li data-tone="info"></li></ul>
  </section>
</view-stack>
```
```css
.app { block-size: 100dvh; }
.tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-3); margin: 0; padding: 0 var(--space-4) var(--space-5); list-style: none; }
.tile {
  display: grid;
  align-content: end;
  justify-content: stretch;
  justify-items: start;
  gap: var(--space-1);
  inline-size: 100%;
  aspect-ratio: 1;
  padding: var(--space-4);
  border: 1px solid transparent;
  border-radius: var(--radius-2xl);
  background: linear-gradient(160deg, var(--tone-subtle), var(--tone-subtle-active));
  box-shadow: var(--shadow-border);
  color: var(--tone-text);
  line-height: var(--leading-caption);
  text-align: start;
  white-space: normal;
}
.tile > span { text-box: normal; }
.name { font-size: var(--text-heading); font-weight: var(--weight-semibold); }
.count { color: var(--color-text-secondary); font-size: var(--text-caption); }
.hero {
  margin: 0 var(--space-4) var(--space-4);
  padding: var(--space-8) var(--space-5) var(--space-5);
  border-radius: var(--radius-2xl);
  background: linear-gradient(160deg, var(--tone-subtle), var(--tone-subtle-active));
  color: var(--tone-text);
}
.hero [data-part="large-title"] { padding: 0; color: inherit; }
.hero p { margin: 0; color: var(--color-text-secondary); }
.photos { display: grid; grid-template-columns: repeat(3, 1fr); gap: 2px; margin: 0; padding: 0 var(--space-4); list-style: none; }
.photos li { aspect-ratio: 1; border-radius: var(--radius-sm); background: linear-gradient(135deg, var(--tone-subtle-hover), var(--tone-solid)); }
@media (forced-colors: active) { .tile, .hero { border-color: CanvasText; } }
```
::

### Back and forward in the browser

With `history`, every push adds an entry to the session history. The browser's back and forward buttons, and its own back gesture, go back and forth through the stack, and a reload restores it. `history="hash"` also writes `#view` into the URL, so a view can be linked and opens on load. The stack needs an `id`. The edge swipe is off, because the browser's gesture already goes back; the element skips its own animation when the browser has just played one.

::demo{title="Checkout" device="phone" padding="0" align="start"}
```html
<view-stack id="checkout" class="app" history="hash">
  <section data-view="plans">
    <div data-part="header"><span data-part="title" aria-hidden="true">Plans</span></div>
    <h2 data-part="large-title">Plans</h2>
    <ul class="group" role="list">
      <li><button type="button" class="row" commandfor="checkout" command="--push" data-view="team"><span class="label">Team</span><span class="value">€12 per seat</span></button></li>
      <li><button type="button" class="row" commandfor="checkout" command="--push" data-view="business"><span class="label">Business</span><span class="value">€24 per seat</span></button></li>
    </ul>
  </section>
  <section data-view="team" hidden>
    <div data-part="header"><button type="button" commandfor="checkout" command="--back">Plans</button><span data-part="title" aria-hidden="true">Team</span></div>
    <h2 data-part="large-title">Team</h2>
    <div class="body">
      <p>Shared projects, roles and single sign-on. €12 per seat, billed monthly.</p>
      <label class="field">Seats <input type="number" name="seats" value="5" min="1" inputmode="numeric"></label>
      <button type="button" data-variant="solid" commandfor="checkout" command="--push" data-view="pay">Continue to payment</button>
    </div>
  </section>
  <section data-view="business" hidden>
    <div data-part="header"><button type="button" commandfor="checkout" command="--back">Plans</button><span data-part="title" aria-hidden="true">Business</span></div>
    <h2 data-part="large-title">Business</h2>
    <div class="body">
      <p>Everything in Team, plus audit logs, data residency and a named contact. €24 per seat, billed monthly.</p>
      <label class="field">Seats <input type="number" name="seats" value="20" min="10" inputmode="numeric"></label>
      <button type="button" data-variant="solid" commandfor="checkout" command="--push" data-view="pay">Continue to payment</button>
    </div>
  </section>
  <section data-view="pay" hidden>
    <div data-part="header"><button type="button" commandfor="checkout" command="--back">Plan</button><span data-part="title" aria-hidden="true">Payment</span></div>
    <h2 data-part="large-title">Payment</h2>
    <div class="body">
      <p>You pay monthly for the seats you chose, and can change them at any time.</p>
      <button type="button" data-variant="solid" commandfor="checkout" command="--reset">Start over</button>
    </div>
  </section>
</view-stack>
```
```css
.app { --view-stack-bg-override: var(--color-bg-sunken); block-size: 100dvh; }
.body { display: grid; gap: var(--space-4); padding: 0 var(--space-4) var(--space-5); }
.body p { margin: 0; color: var(--color-text-secondary); }
.field { display: grid; gap: var(--space-2); font-weight: var(--weight-medium); }
.group { margin: 0 var(--space-4) var(--space-5); padding: 0; overflow: clip; border: 1px solid transparent; border-radius: var(--radius-2xl); background: var(--color-bg-surface); box-shadow: var(--shadow-border); list-style: none; }
[data-part="header"] + .group { margin-block-start: var(--space-4); }
.group > li + li { box-shadow: inset 0 1px 0 var(--color-border-separator); }
.row { display: flex; align-items: center; gap: var(--space-3); box-sizing: border-box; inline-size: 100%; min-block-size: var(--control-height-lg); padding: var(--space-2) var(--space-4); border: 0; border-radius: 0; background: transparent; box-shadow: none; scale: none; color: var(--color-text-primary); font: inherit; line-height: var(--leading-body); text-align: start; }
button.row, label.row { cursor: pointer; transition: background-color var(--duration-hover) ease; }
button.row:active, label.row:active { background: var(--color-bg-active); }
.row:focus-visible { outline-offset: calc(var(--focus-ring-width) * -1 - 2px); }
.row > span { text-box: normal; }
.label { flex: 1; min-inline-size: 0; }
.value { color: var(--color-text-secondary); }
button.row[command="--push"]::after {
  content: "";
  inline-size: 0.5rem;
  block-size: 0.875rem;
  background: var(--color-text-secondary);
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 14'%3E%3Cpath d='m1.5 1.5 5 5.5-5 5.5' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center / contain no-repeat;
}
button.row[command="--push"]:dir(rtl)::after { scale: -1 1; }
@media (forced-colors: active) {
  .group { border-color: CanvasText; }
  button.row[command="--push"]::after { background: CanvasText; }
}
```
::

History entries are recorded in `history.state` under `view-stack:<id>`, next to whatever your router keeps there. `--back` and `--reset` go back through the stack's own entries when there are enough of them. A page opened on a deep link has none behind it, and neither does an entry that another stack or your router added last, so back stays in the page and replaces the entry instead of leaving the site or undoing someone else's navigation. In hash mode, a link to `#view` (or an edited URL) opens that view too.

### Inside a card

A stack without a set height is as tall as the view it shows, so it fits in a card, a popover or a sidebar. The card grows and shrinks between views as they slide. Script can drive it too: `push()`, `back()` and `reset()` return a promise that settles when the transition ends, and `viewchange` tells you which view is on screen and where you came from. Here it clears the email form when you leave it.

::demo{title="Invite people" height="440"}
```html
<article class="invite">
  <view-stack id="invite">
    <section data-view="start">
      <div data-part="header"><h2 data-part="title">Invite people</h2></div>
      <div class="body">
        <p>People you invite can see and edit this project.</p>
        <button type="button" data-variant="solid" commandfor="invite" command="--push" data-view="email">Invite by email</button>
        <button type="button" commandfor="invite" command="--push" data-view="link">Share a link</button>
      </div>
    </section>
    <section data-view="email" hidden>
      <div data-part="header"><button type="button" commandfor="invite" command="--back">Invite people</button><h2 data-part="title">By email</h2></div>
      <form class="body">
        <label class="field">Email addresses <input type="email" name="emails" multiple required autocomplete="off" placeholder="maya@example.com"></label>
        <button type="submit" data-variant="solid">Send invites</button>
      </form>
    </section>
    <section data-view="link" hidden>
      <div data-part="header"><button type="button" commandfor="invite" command="--back">Invite people</button><h2 data-part="title">Share a link</h2></div>
      <div class="body">
        <p>Anyone with the link can join as a viewer.</p>
        <code class="link">https://example.com/join/7f3k</code>
      </div>
    </section>
  </view-stack>
  <p class="status" role="status"></p>
</article>
```
```css
.invite {
  --view-stack-bg-override: var(--color-bg-raised);
  inline-size: min(100%, 24rem);
  overflow: clip;
  border: 1px solid transparent;
  border-radius: var(--radius-2xl);
  background: var(--color-bg-raised);
  box-shadow: var(--shadow-border), var(--shadow-2);
}
.body { display: grid; gap: var(--space-3); padding: var(--space-4) var(--space-5) var(--space-5); }
.body p { margin: 0; color: var(--color-text-secondary); }
.field { display: grid; gap: var(--space-2); font-weight: var(--weight-medium); }
.link { padding: var(--space-3); border-radius: var(--radius-md); background: var(--color-bg-sunken); overflow-wrap: anywhere; }
.status { margin: 0; padding: 0 var(--space-5) var(--space-4); color: var(--color-text-secondary); font-size: var(--text-caption); }
.status:empty { display: none; }
@media (forced-colors: active) { .invite { border-color: CanvasText; } }
```
```js
const stack = document.getElementById('invite')
const form = stack.querySelector('form')
const status = document.querySelector('.status')

// viewchange says which view is on screen and where you came from.
stack.addEventListener('viewchange', (event) => {
  const { view, previous } = event.detail
  if (previous === 'email') form.reset()
  if (view !== 'start') status.textContent = ''
})

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  // reset() settles once the stack is back on the first view.
  await stack.reset()
  status.textContent = 'Invites sent.'
})
```
::

### Right to left

In right-to-left pages, views push in from the left, the back chevron points right and the edge swipe starts at the right edge.

::demo{title="הגדרות" device="phone" dir="rtl" padding="0" align="start"}
```html
<view-stack id="rtl-settings" class="app" lang="he">
  <section data-view="home">
    <div data-part="header"><span data-part="title" aria-hidden="true">הגדרות</span></div>
    <h2 data-part="large-title">הגדרות</h2>
    <ul class="group" role="list">
      <li><button type="button" class="row" commandfor="rtl-settings" command="--push" data-view="notifications"><span class="label">התראות</span><span class="value">מופעלות</span></button></li>
      <li><button type="button" class="row" commandfor="rtl-settings" command="--push" data-view="privacy"><span class="label">פרטיות</span></button></li>
    </ul>
  </section>
  <section data-view="notifications" hidden>
    <div data-part="header"><button type="button" commandfor="rtl-settings" command="--back">הגדרות</button><h2 data-part="title">התראות</h2></div>
    <ul class="group" role="list" aria-label="התראות">
      <li><label class="row"><span class="label">הצגת תצוגה מקדימה</span><input type="checkbox" role="switch" checked></label></li>
      <li><label class="row"><span class="label">צלילים</span><input type="checkbox" role="switch"></label></li>
    </ul>
  </section>
  <section data-view="privacy" hidden>
    <div data-part="header"><button type="button" commandfor="rtl-settings" command="--back">הגדרות</button><h2 data-part="title">פרטיות</h2></div>
    <ul class="group" role="list" aria-label="פרטיות">
      <li><label class="row"><span class="label">שירותי מיקום</span><input type="checkbox" role="switch" checked></label></li>
    </ul>
  </section>
</view-stack>
```
```css
.app { --view-stack-bg-override: var(--color-bg-sunken); block-size: 100dvh; }
.group { margin: 0 var(--space-4) var(--space-5); padding: 0; overflow: clip; border: 1px solid transparent; border-radius: var(--radius-2xl); background: var(--color-bg-surface); box-shadow: var(--shadow-border); list-style: none; }
[data-part="header"] + .group { margin-block-start: var(--space-4); }
.group > li + li { box-shadow: inset 0 1px 0 var(--color-border-separator); }
.row { display: flex; align-items: center; gap: var(--space-3); box-sizing: border-box; inline-size: 100%; min-block-size: var(--control-height-lg); padding: var(--space-2) var(--space-4); border: 0; border-radius: 0; background: transparent; box-shadow: none; scale: none; color: var(--color-text-primary); font: inherit; line-height: var(--leading-body); text-align: start; }
button.row, label.row { cursor: pointer; transition: background-color var(--duration-hover) ease; }
button.row:active, label.row:active { background: var(--color-bg-active); }
.row:focus-visible { outline-offset: calc(var(--focus-ring-width) * -1 - 2px); }
.row > span { text-box: normal; }
.label { flex: 1; min-inline-size: 0; }
.value { color: var(--color-text-secondary); }
button.row[command="--push"]::after {
  content: "";
  inline-size: 0.5rem;
  block-size: 0.875rem;
  background: var(--color-text-secondary);
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 14'%3E%3Cpath d='m1.5 1.5 5 5.5-5 5.5' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center / contain no-repeat;
}
button.row[command="--push"]:dir(rtl)::after { scale: -1 1; }
@media (forced-colors: active) {
  .group { border-color: CanvasText; }
  button.row[command="--push"]::after { background: CanvasText; }
}
```
::

### In a framework

The stack takes properties and fires DOM events, so frameworks bind it like any element. Keep the views in your template and let the element show and hide them. In Vue:

```vue [SettingsStack.vue]
<script setup lang="ts">
import { ref } from 'vue'

const current = ref('settings')
function onViewChange(event: CustomEvent<{ view: string }>) {
  current.value = event.detail.view
}
</script>

<template>
  <view-stack id="settings" :view="current" @viewchange="onViewChange">
    <section data-view="settings">
      <h2>Settings</h2>
      <button commandfor="settings" command="--push" data-view="wifi">Wi-Fi</button>
    </section>
    <section data-view="wifi" hidden>
      <button commandfor="settings" command="--back">Settings</button>
      <h2>Wi-Fi</h2>
    </section>
  </view-stack>
</template>
```

Writing `view` pushes the view, or goes back to it when it is already in the stack, without firing `viewchange`. Writing `stack` jumps straight to a path, such as a deep link from your router: `stack.stack = ['settings', 'wifi']`. In React 19, pass `onviewchange` as a prop (the event name is lowercase).

## API

::api{tag="view-stack"}
::

## Styling

The element draws nothing: it shows one view at a time, runs the transitions and scrubs the swipe. The skin gives views an opaque background (the swipe reveals one view under another), lets each view scroll on its own, styles the bar, the back button and the titles, and plays the transitions.

| State | When |
| --- | --- |
| `:state(can-go-back)` | There is a view to go back to. |
| `:state(pushing)`, `:state(popping)` | A transition is playing. The view on screen carries `view-transition-name: view-stack-view`. |
| `:state(zoom)` | The transition playing is a zoom. |
| `:state(swiping)` | A finger is dragging the view, or the view is settling after the swipe. |
| `:state(collapsed)` | The shown view's large title has scrolled under its bar. |

| Part | What it is |
| --- | --- |
| `::part(scrim)` | The layer between the previous and the current view during a swipe. The element fades it out as you drag; the skin gives it its color. |

Transitions are view transitions typed `view-stack` plus `push` or `pop`, and `zoom` or `rtl` when they apply. Style them with `:active-view-transition-type()`, on the stack for element-scoped transitions and on `:root` for document ones. The zoom's tile and view share a generated name and the view-transition class `view-stack-morph`, so `::view-transition-group(.view-stack-morph)` reaches the morph and nothing else on the page:

```css
@media (prefers-reduced-motion: no-preference) {
  :is(:root, view-stack):active-view-transition-type(view-stack):active-view-transition-type(push)::view-transition-new(view-stack-view) {
    animation-name: slide-up;
  }
}

@keyframes slide-up {
  from { translate: 0 100%; }
}
```

| Skin token | Default | Override on any ancestor |
| --- | --- | --- |
| `--view-stack-bg` | `var(--color-bg-page)` | `--view-stack-bg-override` (it must be opaque) |
| `--view-stack-header-height` | `2.75rem` | `--view-stack-header-height-override` |
| `--view-stack-gutter` | `var(--space-4)` | `--view-stack-gutter-override` (the large title's inset) |
| `--view-stack-scrim` | 45% of `--color-bg-overlay` | `--view-stack-scrim-override` |
| `--view-stack-parallax` | `30%` | `--view-stack-parallax-override` (how far the covered view moves; the swipe reads it too) |
| `--view-stack-dim` | `0.92` | `--view-stack-dim-override` (brightness of the covered view) |
| `--view-stack-duration`, `--view-stack-easing` | `--spring-default-duration`, `--spring-default` | `--view-stack-duration-override`, `--view-stack-easing-override` |
| `--view-stack-recede-scale` | `0.94` | `--view-stack-recede-scale-override` (the grid behind a zoom) |
| `--view-stack-zoom-radius` | `var(--radius-2xl)` | `--view-stack-zoom-radius-override` (the corners a zoom opens from; match your tiles) |

Document transitions (every stack whose views scroll, which the skin sets up) have pseudo-elements that inherit from the root, not the stack: the element forwards the stack's values of these tokens there when a transition starts, so overrides on the stack or any ancestor still apply.

## Accessibility

::keyboard-map
---
keys:
  - keys: [Tab]
    action: Moves through the view on screen. Hidden views are out of the tab order and the accessibility tree.
  - keys: [Enter, Space]
    action: On a push button, opens its view and moves focus to the view's heading. On a back button, returns to the previous view and moves focus to the button that opened the one you left. From the keyboard the change is instant.
---
::

- **No APG widget pattern.** A stack is a set of regions, one shown at a time; the controls are ordinary buttons. Each view is a `<section>` named by its heading, so every view needs one: a large title, or a bar title marked up as a heading.
- **Focus follows the navigation.** A push focuses the new view's heading (the element adds `tabindex="-1"`), so screen readers announce where you are. A pop returns focus to the button you came from. Changes from script move focus only when it was inside the stack. When a `stack` write, a history restore or your framework hides or removes the view that holds focus, focus moves to the heading of the view shown.
- **Swiping is never the only way** (WCAG 2.5.7). Every view that can go back needs a back button, which is also what keyboard, mouse and switch users use. The swipe only starts from a finger or a pen at the edge. While you drag, the view underneath is `inert`: it can't be reached with Tab or a screen reader until it is the view on screen.
- **Name the back button** after the view it returns to ("Settings"), and give the bar's small title `aria-hidden="true"` when a large title names the view.
- **Back and reset buttons outside the stack** get `aria-disabled="true"` while there is nothing to go back to.
- **Motion.** Transitions are movement across the screen, so they are instant under reduced motion, as are keyboard-initiated changes. The swipe still follows your finger, and lets go without a spring.
- **Forced colors.** The bar keeps a real edge when it turns to glass, the moving view gets an outline during a swipe, and the back chevron paints in the link color.
- **Targets.** Back buttons are at least 44px tall on touch screens.

## Platform

::tiers{tag="view-stack"}
::

- **Element-scoped view transitions** (Chromium 147 and later) animate stacks whose views don't scroll on their own. Chromium aborts element-scoped transitions at random when the view is a scroll container, and the default skin lets every view scroll, so skinned stacks take a document view transition, which is reliable. Firefox and Safari use document transitions throughout; older browsers switch instantly.
- **View transition types** style push, pop and zoom separately. Without them the transition falls back to a crossfade.
- **The Navigation API** tells the element when the browser has already animated a back traversal (Safari's back swipe), so it doesn't animate twice. The History API does the rest everywhere.
- **Without invoker commands** (`--push`, `--back`, `--reset`), load `webui.dev/polyfills`, or call the methods.

## Patterns

::card-grid
:pattern-card{name="navigation-stack"}
::
