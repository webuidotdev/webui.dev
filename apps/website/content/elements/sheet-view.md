---
title: Sheet view
description: Turns a native dialog or popover into a sheet that rests on detents and follows the finger, the mouse, the wheel and the keyboard.
tag: sheet-view
category: Overlays
wave: W1
status: experimental
apg: https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
---

`<sheet-view>` turns your `<dialog>` into a sheet. You write the dialog and open it the usual way, with `command="show-modal"`; the browser still handles modality, focus, Escape and `closedby`. Put a `<sheet-view>` inside it with your panel, and the dialog becomes a sheet that rises from an edge, rests on the heights you choose, follows the finger through native scrolling, and animates out on every way of closing it: a swipe, Escape, a tap outside, a close button or a form. It works from the bottom, the top and either side, in modal dialogs and in non-modal popovers, and stacks.

::demo{title="Comments" device="phone" align="start"}
```html
<article class="post">
  <p class="post-author"><span class="avatar" aria-hidden="true">LB</span> Lena Brandt · 2 h</p>
  <p>First light over the harbor. Worth the 5 a.m. alarm.</p>
  <div class="post-photo" role="img" aria-label="Boats at sunrise"></div>
  <button type="button" commandfor="comments" command="show-modal">24 comments</button>
</article>

<dialog id="comments" closedby="any" aria-labelledby="comments-title" autofocus>
  <sheet-view detents="medium large">
    <section class="comments">
      <button type="button" data-part="handle" aria-label="Resize comments"></button>
      <header>
        <h2 id="comments-title">Comments</h2>
        <button type="button" data-variant="ghost" data-size="sm" commandfor="comments" command="close">Done</button>
      </header>
      <ol class="comment-list">
        <li><span class="avatar" aria-hidden="true">MO</span><p><strong>Marco</strong> The colors in the water!</p></li>
        <li><span class="avatar" aria-hidden="true">AK</span><p><strong>Aiko</strong> Which pier is this? I want to go this weekend.</p></li>
        <li><span class="avatar" aria-hidden="true">LB</span><p><strong>Lena</strong> @Aiko the old ferry pier, left of the lighthouse.</p></li>
        <li><span class="avatar" aria-hidden="true">SR</span><p><strong>Sam</strong> Setting an alarm for tomorrow.</p></li>
        <li><span class="avatar" aria-hidden="true">JN</span><p><strong>Jonas</strong> Print this one. Seriously.</p></li>
        <li><span class="avatar" aria-hidden="true">PV</span><p><strong>Priya</strong> The fog on the left is perfect.</p></li>
        <li><span class="avatar" aria-hidden="true">TE</span><p><strong>Tomás</strong> Was it cold? It looks cold.</p></li>
        <li><span class="avatar" aria-hidden="true">LB</span><p><strong>Lena</strong> @Tomás freezing. Bring gloves.</p></li>
        <li><span class="avatar" aria-hidden="true">HW</span><p><strong>Hana</strong> Adding it to my list.</p></li>
      </ol>
    </section>
  </sheet-view>
</dialog>
```
```css
.post { display: grid; gap: var(--space-3); }
.post p { margin: 0; }
.post-author { display: flex; align-items: center; gap: var(--space-2); color: var(--color-text-secondary); font-size: var(--text-caption); }
.post-photo {
  aspect-ratio: 4 / 3;
  border-radius: var(--radius-xl);
  background: linear-gradient(180deg, var(--color-warning-subtle-bg), var(--color-info-subtle-bg) 60%, var(--color-info-subtle-bg-active));
}

.comments { display: flex; flex-direction: column; gap: var(--space-3); }
.comments header { display: flex; align-items: center; justify-content: space-between; }
.comments h2 { margin: 0; font-size: var(--text-heading); }

/* The list scrolls only at the large detent: below it, a swipe up grows the sheet first. */
.comment-list { flex: 1; min-block-size: 0; margin: 0; padding: 0; list-style: none; overflow-y: auto; }
sheet-view:not([detent="large"]) .comment-list { overflow: hidden; }
.comment-list li { display: flex; gap: var(--space-3); margin: 0; padding-block: var(--space-3); }
.comment-list p { margin: 0; }
.comment-list strong { display: block; font-size: var(--text-caption); }
```
::

## Anatomy

::anatomy{tag="sheet-view"}
```html
<button commandfor="share" command="show-modal">Share</button>  <!-- any invoker of the dialog -->

<dialog id="share" closedby="any" aria-labelledby="share-title">  <!-- yours: modality, focus, Escape -->
  <sheet-view detents="medium large">        <!-- the only child: the scroll-snap viewport -->
    <article>                                 <!-- your panel: the one element child, any markup -->
      <button data-part="handle" aria-label="Resize sheet"></button>  <!-- optional grabber -->
      <h2 id="share-title">Share</h2>
      <button commandfor="share" command="close">Done</button>
    </article>
  </sheet-view>
</dialog>
```
::

- **The container stays native.** A modal sheet is a `<dialog>` opened with `show-modal`. A non-modal one is a `<dialog popover="manual">` (or any `[popover]`) opened with `toggle-popover`. The element turns the container into a transparent layer that covers the viewport, and the container's own `::backdrop` is the scrim: style it as for any dialog.
- **`<sheet-view>` is the scroller.** It is a scroll-snap viewport: a closed position, then one snap point per detent. Touch, trackpads and the wheel move the sheet by scrolling it, so they feel native everywhere; the element adds mouse drags, the enter and exit motion, and the keyboard.
- **The panel is yours.** Style it any way you like. The skin gives it a material surface, a radius on its free edge, safe-area padding and a grabber style for `[data-part="handle"]`.

## Examples

### Detents

`detents` lists where the sheet can rest, and the first one is where it opens. `medium` is half the viewport, `large` the full height below a strip of the page, `content` the panel's own height. Lengths and percentages of the viewport work too. Set `detent` to open somewhere else, and read it (or listen for `detentchange`) to know where the sheet is.

::demo{title="Detents" device="phone"}
```html
<div class="choices">
  <button type="button" commandfor="receipt" command="show-modal">As tall as its content</button>
  <button type="button" commandfor="lyrics" command="show-modal">9rem, 60% and large</button>
  <button type="button" commandfor="terms" command="show-modal">Opens at large</button>
</div>

<dialog id="receipt" closedby="any" aria-labelledby="receipt-title">
  <sheet-view detents="content">
    <article class="panel">
      <h2 id="receipt-title">Order #4172</h2>
      <dl class="receipt">
        <dt>Oat flat white</dt><dd>€3.80</dd>
        <dt>Cardamom bun</dt><dd>€3.20</dd>
        <dt>Total</dt><dd>€7.00</dd>
      </dl>
      <button type="button" data-variant="solid" commandfor="receipt" command="close">Done</button>
    </article>
  </sheet-view>
</dialog>

<dialog id="lyrics" closedby="any" aria-labelledby="lyrics-title">
  <sheet-view detents="9rem 60% large">
    <article class="panel">
      <button type="button" data-part="handle" aria-label="Resize lyrics"></button>
      <h2 id="lyrics-title">Up next</h2>
      <p>Three resting heights: a peek, most of the screen, and all of it. Press the grabber to step through them.</p>
    </article>
  </sheet-view>
</dialog>

<dialog id="terms" closedby="any" aria-labelledby="terms-title">
  <sheet-view detents="medium large" detent="large">
    <article class="panel">
      <button type="button" data-part="handle" aria-label="Resize terms"></button>
      <h2 id="terms-title">Terms of service</h2>
      <p>Opens at <code>large</code> with <code>detent="large"</code>, and can still rest at half height.</p>
    </article>
  </sheet-view>
</dialog>
```
```css
.choices { display: grid; gap: var(--space-2); inline-size: min(100%, 20rem); }
.panel { display: grid; align-content: start; gap: var(--space-4); }
.panel h2, .panel p { margin: 0; }
.receipt { display: grid; grid-template-columns: 1fr auto; gap: var(--space-2); margin: 0; }
.receipt dt { margin: 0; font-weight: var(--weight-regular); }
.receipt dd { margin: 0; font-variant-numeric: tabular-nums; }
.receipt :is(dt, dd):nth-last-child(-n + 2) { padding-block-start: var(--space-2); border-block-start: 1px solid var(--color-border-separator); font-weight: var(--weight-semibold); }
```
::

Commands move an open sheet from buttons anywhere on the page: `--expand` and `--collapse` step one detent, and `--detent` goes to the detent named in `data-detent`. Invokers of `--expand` and `--collapse` get `aria-disabled="true"` when there is nowhere left to go.

```html
<button commandfor="player" command="--detent" data-detent="large">Show lyrics</button>
<button commandfor="player" command="--collapse">Smaller</button>
```

### Drawers

`side` picks the edge: `bottom` (the default), `top`, `start` or `end`. `start` and `end` follow the writing direction, so a start drawer comes from the right in a right-to-left page. `detents="content"` makes a drawer exactly as wide as its panel.

::demo{title="Navigation drawer" device="phone" align="start" dir="rtl"}
```html
<header class="bar" lang="he">
  <button type="button" data-variant="ghost" data-icon-only aria-label="פתיחת תפריט" commandfor="menu" command="show-modal">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg>
  </button>
  <strong>דואר נכנס</strong>
</header>

<dialog id="menu" closedby="any" aria-label="ניווט" lang="he">
  <sheet-view side="start" detents="content">
    <nav class="nav">
      <button type="button" class="nav-close" data-variant="ghost" data-icon-only aria-label="סגירת התפריט" commandfor="menu" command="close">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg>
      </button>
      <a href="#inbox" aria-current="page">דואר נכנס</a>
      <a href="#starred">מסומנים בכוכב</a>
      <a href="#sent">נשלחו</a>
      <a href="#drafts">טיוטות</a>
      <a href="#archive">ארכיון</a>
    </nav>
  </sheet-view>
</dialog>
```
```css
.bar { display: flex; align-items: center; gap: var(--space-2); }
.bar strong { font-size: var(--text-heading); }
.nav { display: grid; align-content: start; gap: 2px; }
.nav-close { justify-self: end; margin-block-end: var(--space-2); }
.nav a { padding: var(--space-3); border-radius: var(--radius-lg); color: var(--color-text-primary); text-decoration: none; }
.nav a[aria-current="page"] { background: var(--color-bg-selected); color: var(--color-accent-text); font-weight: var(--weight-medium); }
```
::

### Floating sheet

`data-variant="floating"` on the panel detaches it from the edges and rounds every corner. It suits short prompts with `detents="content"`.

::demo{title="Floating prompt" device="phone" scheme="dark"}
```html
<button type="button" data-variant="solid" commandfor="backup" command="show-modal">Back up photos</button>

<dialog id="backup" closedby="any" aria-labelledby="backup-title" aria-describedby="backup-text" autofocus>
  <sheet-view detents="content">
    <form class="prompt" method="dialog" data-variant="floating">
      <h2 id="backup-title">Back up 1,284 photos?</h2>
      <p id="backup-text">They'll upload over Wi-Fi while your phone charges. It takes about 40 minutes.</p>
      <button type="submit" value="start" data-variant="solid" data-size="lg">Start backup</button>
      <button type="submit" value="later" data-variant="ghost" data-size="lg">Not now</button>
    </form>
  </sheet-view>
</dialog>
```
```css
.prompt { display: grid; gap: var(--space-2); text-align: center; }
.prompt h2 { margin: var(--space-2) 0 0; font-size: var(--text-title); text-wrap: balance; }
.prompt p { margin: 0 0 var(--space-4); color: var(--color-text-secondary); text-wrap: pretty; }
.prompt button { border-radius: var(--radius-full); }
```
::

### Page sheet

One `large` detent covers the page on a phone. On a wider screen the skin's hooks make the same sheet a centered card: `--sheet-size` sets its height, `--sheet-inset` lifts it off the edge, and `--sheet-edge-radius` rounds the corners on that edge. It still rises from the bottom and swipes back down.

::demo{title="New event" device="tablet"}
```html
<button type="button" data-variant="solid" commandfor="event" command="show-modal">New event</button>

<dialog id="event" class="page-sheet" closedby="closerequest" aria-labelledby="event-title">
  <sheet-view detents="large">
    <form class="page" method="dialog">
      <header>
        <button type="submit" value="cancel" formnovalidate data-variant="ghost">Cancel</button>
        <h2 id="event-title">New event</h2>
        <button type="submit" value="add" data-variant="solid">Add</button>
      </header>
      <div class="fields">
        <div class="field"><label for="event-name">Title</label><input id="event-name" required autofocus></div>
        <div class="field"><label for="event-start">Starts</label><input id="event-start" type="datetime-local" value="2026-10-14T09:30"></div>
        <div class="field"><label for="event-notes">Notes</label><textarea id="event-notes" rows="4"></textarea></div>
      </div>
    </form>
  </sheet-view>
</dialog>
```
```css
.page-sheet { --sheet-padding-override: 0px; }
.page { display: flex; flex-direction: column; overflow: hidden; }
.page header { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; padding: var(--space-3) var(--space-5) var(--space-3) max(0px, var(--space-5) - var(--space-4)); border-block-end: 1px solid var(--color-border-separator); }
.page header > :first-child { justify-self: start; }
.page header > :last-child { justify-self: end; }
.page h2 { margin: 0; font-size: var(--text-body); }
.fields { display: grid; align-content: start; gap: var(--space-5); padding: var(--space-5); overflow-y: auto; }

@media (width >= 40rem) {
  .page-sheet {
    --height: min(34rem, 100cqb - 4rem);
    --sheet-max-width-override: 32rem;
    --sheet-size-override: var(--height);
    --sheet-inset-override: calc((100cqb - var(--height)) / 2);
    --sheet-edge-radius-override: var(--radius-3xl);
  }
}
```
::

### Stacked sheets

A sheet can open another from its panel: nest the second dialog inside the first sheet's panel. The lower sheet gets `:state(covered)` and `--nested-count`, and the skin steps it back, smaller and dimmer, in step with the sheet above it.

::demo{title="Settings" device="phone"}
```html
<button type="button" commandfor="settings" command="show-modal">Settings</button>

<dialog id="settings" closedby="any" aria-labelledby="settings-title">
  <sheet-view detents="large">
    <article class="panel">
      <header class="head"><h2 id="settings-title">Settings</h2><button type="button" data-variant="ghost" commandfor="settings" command="close">Done</button></header>
      <ul class="group" role="list">
        <li><label class="switch-row">Notifications <input type="checkbox" role="switch" checked></label></li>
        <li><label class="switch-row">Dark mode <input type="checkbox" role="switch"></label></li>
        <li>
          <button type="button" class="row" commandfor="language" command="show-modal">
            <span>Language</span><span class="value">English</span>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
          </button>
        </li>
      </ul>
      <ul class="group" role="list">
        <li><label class="switch-row">Autoplay videos <input type="checkbox" role="switch" checked></label></li>
        <li><label class="switch-row">Download over cellular <input type="checkbox" role="switch"></label></li>
      </ul>

      <dialog id="language" closedby="any" aria-labelledby="language-title">
        <sheet-view detents="medium large">
          <form class="panel" method="dialog">
            <button type="button" data-part="handle" aria-label="Resize sheet"></button>
            <header class="head"><h2 id="language-title">Language</h2><button type="submit" data-variant="ghost">Done</button></header>
            <label class="switch-row">English <input type="radio" name="language" checked></label>
            <label class="switch-row">Deutsch <input type="radio" name="language"></label>
            <label class="switch-row">Español <input type="radio" name="language"></label>
            <label class="switch-row">日本語 <input type="radio" name="language"></label>
          </form>
        </sheet-view>
      </dialog>
    </article>
  </sheet-view>
</dialog>
```
```css
.panel { display: grid; align-content: start; gap: var(--space-4); }
.head { display: flex; align-items: center; justify-content: space-between; }
.head h2 { margin: 0; font-size: var(--text-heading); }
.group { margin: 0; padding: 0 var(--space-4); border-radius: var(--radius-xl); background-color: var(--color-bg-hover); list-style: none; }
.group li { margin: 0; }
.group li + li { border-block-start: 1px solid var(--color-border-separator); }
.group .switch-row { min-block-size: 3.25rem; }
.row { display: flex; align-items: center; gap: var(--space-2); inline-size: 100%; min-block-size: 3.25rem; padding: 0; border: 0; background: none; box-shadow: none; font-weight: var(--weight-regular); text-align: start; }
.row span:first-child { flex: 1; }
.row .value, .row svg { color: var(--color-text-secondary); }
.row svg { inline-size: 1rem; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
```
::

The [sheet stack](/patterns/sheet-stack) pattern also sends the page back behind the first sheet.

### Non-modal sheet

A `<dialog popover="manual">` opened with `toggle-popover` keeps the page usable: no scrim, no inert page, and the sheet stays until it is toggled again. `dismissible="false"` makes a swipe past the lowest detent spring back, so it can't be lost. The element adds scroll padding to the page, so focused content scrolls clear of the sheet.

::demo{title="Places" device="phone" padding="0"}
```html
<div class="map" role="img" aria-label="Map of the old town"></div>
<button type="button" class="map-toggle" data-variant="solid" commandfor="places" command="toggle-popover">Places</button>

<dialog id="places" popover="manual" aria-labelledby="places-title">
  <sheet-view detents="8.5rem medium large" dismissible="false">
    <article class="places">
      <button type="button" data-part="handle" aria-label="Resize places"></button>
      <h2 id="places-title" class="visually-hidden">Places nearby</h2>
      <input type="search" placeholder="Search places" aria-label="Search places">
      <ul role="list">
        <li><strong>Harbor Coffee</strong><span>Café · 3 min walk</span></li>
        <li><strong>Old Mill Bakery</strong><span>Bakery · 6 min walk</span></li>
        <li><strong>Kelp Park</strong><span>Park · 9 min walk</span></li>
        <li><strong>City Library</strong><span>Library · 12 min walk</span></li>
      </ul>
    </article>
  </sheet-view>
</dialog>
```
```css
.map {
  block-size: 100dvh;
  background:
    repeating-linear-gradient(35deg, transparent 0 46px, var(--color-border-subtle) 46px 50px),
    repeating-linear-gradient(-55deg, transparent 0 80px, var(--color-border-default) 80px 86px),
    var(--color-success-subtle-bg);
}
.map-toggle { position: fixed; inset: var(--space-4) var(--space-4) auto auto; }
.places { display: grid; align-content: start; gap: var(--space-3); }
.places ul { margin: 0; padding: 0; list-style: none; }
.places li { display: grid; margin: 0; padding-block: var(--space-3); border-block-end: 1px solid var(--color-border-separator); }
.places li span { color: var(--color-text-secondary); font-size: var(--text-caption); }
```
```js
// A map app shows its sheet from the start.
document.getElementById('places').showPopover()
```
::

### Forms and the keyboard

A `method="dialog"` form closes the sheet with its animation and keeps the dialog's `returnValue`. When the on-screen keyboard opens, the sheet shrinks above it and every detent is measured again, so the field stays in view. The element reads the keyboard from the VirtualKeyboard API when your page opted into `overlaysContent`, and from the visual viewport otherwise.

::demo{title="Reply" device="phone"}
```html
<button type="button" commandfor="reply" command="show-modal">Reply</button>

<dialog id="reply" closedby="closerequest" aria-labelledby="reply-title">
  <sheet-view detents="content">
    <form class="reply" method="dialog">
      <h2 id="reply-title">Reply to Aiko</h2>
      <label for="reply-text" class="visually-hidden">Message</label>
      <textarea id="reply-text" rows="4" required autofocus placeholder="Sounds good, see you at 7"></textarea>
      <div class="actions">
        <button type="submit" value="cancel" formnovalidate data-variant="ghost">Cancel</button>
        <button type="submit" value="send" data-variant="solid">Send</button>
      </div>
    </form>
  </sheet-view>
</dialog>
```
```css
.reply { display: grid; gap: var(--space-3); }
.reply h2 { margin: 0; font-size: var(--text-heading); }
.actions { display: flex; justify-content: flex-end; gap: var(--space-2); }
```
```js
const dialog = document.getElementById('reply')
dialog.addEventListener('close', () => {
  console.log(`Closed with "${dialog.returnValue}"`)
  dialog.returnValue = ''
})
```
::

### Morph

With `morph`, the sheet grows out of the button that opened it through a view transition, instead of rising from the edge, and closes back into it while the button is still on screen. A swipe still sends it down toward its edge. Opening from the keyboard, and reduced motion, skip the morph.

::demo{title="Add to cart" height="480"}
```html
<button type="button" data-variant="solid" commandfor="cart" command="show-modal">Add to cart</button>

<dialog id="cart" closedby="any" aria-labelledby="cart-title">
  <sheet-view detents="content" morph>
    <article class="added">
      <h2 id="cart-title">Added to your cart</h2>
      <p>Linen overshirt, sand, size M</p>
      <button type="button" data-variant="solid" commandfor="cart" command="close">Keep shopping</button>
    </article>
  </sheet-view>
</dialog>
```
```css
.added { display: grid; gap: var(--space-3); }
.added h2, .added p { margin: 0; }
.added p { color: var(--color-text-secondary); }
```
::

### In frameworks

The element is plain HTML, so frameworks render it as it is. Bind `detent` as a property and listen for `detentchange`; the dialog's own `close` event tells you it closed:

```vue [Vue]
<dialog id="filters" closedby="any" @close="apply">
  <sheet-view detents="medium large" :detent="detent" @detentchange="detent = $event.detail.detent">
    <FilterPanel />
  </sheet-view>
</dialog>
```

```tsx [React 19]
<dialog id="filters" closedby="any" onClose={apply}>
  <sheet-view detents="medium large" detent={detent} ondetentchange={(event) => setDetent(event.detail.detent)}>
    <FilterPanel />
  </sheet-view>
</dialog>
```

## API

::api{tag="sheet-view"}
::

## Styling

The element draws nothing: it publishes states, a timeline and variables, and the skin (or your CSS) draws the panel, the grabber and the scrim.

| State | When |
| --- | --- |
| `:state(open)` | The container is showing. It stays set while the sheet animates out. |
| `:state(ending)` | The sheet is on its way out, before the container closes. Under reduced motion the skin fades the sheet out while it is set, and the element waits for that fade. |
| `:state(snapped)` | The sheet rests on a detent. |
| `:state(dragging)` | A finger or the mouse is moving the sheet. |
| `:state(covered)` | Another sheet is open above this one, from its panel. |
| `:state(instant)` | The sheet is jumping (opened at load, reduced motion, a new viewport size): skip transitions. |
| `:state(side-bottom)`, `side-top`, `side-start`, `side-end` | The edge it comes from. |

| Part | What it is |
| --- | --- |
| `::part(track)` | The scroll content behind the panel, which holds the snap points. It has no look. |

| Timeline or variable | Value |
| --- | --- |
| `--sheet` | A scroll timeline on open sheets: 0 when closed, 1 at the end of the travel. The skin sets `timeline-scope: --sheet` on `body`, so anything on the page can follow the sheet. |
| `--sheet-progress` | The same travel as a number on the container, from 0 to 1, for its `::backdrop`: `dialog::backdrop { opacity: var(--sheet-progress) }`. It doesn't inherit into the sheet; bind content to `--sheet` instead. |
| `--detent-height` | How much of the sheet shows at its current detent, in pixels. |
| `--keyboard-inset` | The height of the on-screen keyboard, while it is open. |
| `--nested-count` | How many sheets are open above this one: `0` when none. |

| Skin token | Default | Override on any ancestor |
| --- | --- | --- |
| `--sheet-radius` | `var(--radius-3xl)` | `--sheet-radius-override` |
| `--sheet-padding` | `var(--space-fluid-2)` | `--sheet-padding-override` |
| `--sheet-gap` | 40px, or the status bar plus 12px | `--sheet-gap-override` (the page left above the largest detent) |
| `--sheet-max-width` | `40rem` | `--sheet-max-width-override` |
| `--sheet-size` | `calc(100cqb - var(--sheet-gap))` | `--sheet-size-override` (the panel's height) |
| `--sheet-inset` | `0px` | `--sheet-inset-override` (the space between the panel and its edge) |
| `--sheet-edge-radius` | `var(--radius-conditional)` | `--sheet-edge-radius-override` |
| `--sheet-drawer-width` | `min(22rem, 100cqi - 3rem)` | `--sheet-drawer-width-override` |
| `--sheet-handle-width`, `--sheet-handle-height` | `2.25rem`, `0.3125rem` | `--sheet-handle-width-override`, `--sheet-handle-height-override` |
| `--sheet-floating-margin`, `--sheet-floating-radius` | `var(--space-2)`, `var(--radius-4xl)` | `--sheet-floating-margin-override`, `--sheet-floating-radius-override` |
| `--sheet-covered-scale`, `--sheet-covered-dim` | `0.94`, `0.86` | `--sheet-covered-scale-override`, `--sheet-covered-dim-override` |

The panel is a child of a size container, so `100cqb` is the height above the keyboard and `100cqi` the viewport's width. Bind your own keyframes to the sheet's travel with the `--sheet` timeline. Your own animations need scroll-driven animations, so guard them with `@supports`: the element's Firefox fallback only drives `--sheet-progress` and a covered sheet.

```css
/* The header's shadow appears as the sheet reaches full height. */
@keyframes lift { from { box-shadow: none } to { box-shadow: var(--shadow-2) } }
@supports (animation-timeline: scroll()) {
  sheet-view > .panel > header {
    animation: lift linear both;
    animation-timeline: --sheet;
    animation-range: 80% 100%;
  }
}

/* A darker scrim. The skin already follows the sheet with opacity: var(--sheet-progress). */
#player::backdrop { background-color: rgb(0 0 0 / 0.6); }

/* A sheet that is always dark. */
#player > sheet-view > .panel { color-scheme: dark; }
```

The sheet enters in 500 ms on `--ease-drawer` and leaves in 375 ms, driven by its scroll position so the scrim, a covered sheet and your `--sheet` animations follow each frame. Releasing a mouse drag hands its speed to a spring, with a little bounce only after a flick. A flick goes to the detent its momentum points at, at least one detent on, and past the largest detent the sheet resists instead of stopping.

## Accessibility

::keyboard-map
---
keys:
  - keys: [Escape]
    action: Asks the dialog to close (a cancelable cancel event), then animates the sheet out. Focus returns to the invoker.
  - keys: [Enter, Space]
    action: On the grabber, steps to the next detent, and from the largest back to the smallest.
  - keys: [ArrowUp, ArrowDown]
    action: On the grabber of a bottom sheet, grows or shrinks the sheet by one detent. A top sheet grows with ArrowDown.
  - keys: [ArrowLeft, ArrowRight]
    action: On the grabber of a drawer, grows it with the arrow that points away from its edge and shrinks it with the other. They follow the writing direction.
  - keys: [Home, End]
    action: On the grabber, goes to the smallest or the largest detent.
  - keys: [Tab, Shift+Tab]
    action: Moves through the panel. A modal sheet keeps focus inside, as the dialog does.
---
::

- **It is still your dialog.** Screen readers announce a modal dialog named by `aria-labelledby`, the page behind is inert, and focus returns to the invoker on close. Put `autofocus` on the dialog itself (or on the first field of a form) so the first focus doesn't scroll the sheet.
- **An alternative to dragging.** Give the sheet a grabber, a `[data-part="handle"]` button with a name. A press steps through the detents and the arrow keys grow and shrink the sheet, which is what WCAG 2.5.7 asks of dragging. The grabber gets `aria-expanded` (true at the largest detent), and each step is announced as a share of the screen, such as "50%", in the page's language. Without a name, the element fills in an English "Resize sheet" and warns in development.
- **A visible way out.** Swiping and tapping outside are shortcuts. Every sheet should have a close button, a Done or a Cancel.
- **Layers above the sheet.** A menu, a select picker or a confirm dialog opened over the sheet takes the next Escape, and presses inside it never count as outside the sheet.
- **Non-modal sheets** leave the page usable, and the element pads the page's scrolling by the sheet's height, so content that gets focus scrolls clear of it (WCAG 2.4.11).
- **Inner scrolling.** Lists inside the panel scroll first; at their top, a swipe down moves on to the sheet. Don't set `overscroll-behavior: contain` on them, or the sheet can't be swiped closed from the list.
- **Motion.** Under reduced motion the sheet jumps between detents, crossfades in and out (with the skin), and covered sheets only dim. It still follows the finger, and a mouse release settles without bounce. Moves from the keyboard, on the grabber or through `--expand`, `--collapse` and `--detent` invokers, never animate.
- **Forced colors.** The panel gets a real border and the grabber stays visible.

See the [ARIA Authoring Practices modal dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/).

## Platform

::tiers{tag="sheet-view"}
::

- **Scroll snap** moves the sheet with native physics everywhere. The element reads where it came to rest from `scrollsnapchange` where it exists, and from the geometry after `scrollend` (or a short pause) elsewhere.
- **Without scroll-driven animations** (Firefox before 159), the element scrubs `--sheet-progress` and the skin's `--sheet` animations from script, so the scrim and a covered sheet still follow the drag.
- **Without `closedby`** (Safari), the element closes on a tap outside the panel itself when the dialog has `closedby="any"`; load `webui.dev/polyfills` for dialogs without a sheet.
- **Without invoker commands**, load `webui.dev/polyfills`. The sheet also opens from `showModal()` and `showPopover()` in your own code.
- **Without view transitions**, `morph` falls back to the regular rise from the edge and the slide back down.
- **Without the VirtualKeyboard API**, the element reads the on-screen keyboard from the visual viewport.
- **Direct `dialog.close()`** from your code closes at once. Use `requestClose()` to get the animation (set `returnValue` first if you need it).

## Patterns

::card-grid
:pattern-card{name="sheet"}
:pattern-card{name="sheet-stack"}
:pattern-card{name="drawer"}
:pattern-card{name="floating-sheet"}
:pattern-card{name="page-sheet"}
::
