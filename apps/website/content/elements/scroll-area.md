---
title: Scroll area
description: A native scroll container that fades its edges where there is more to see, reports which way it scrolls, becomes focusable when nothing inside is, and keeps chats pinned to the latest message.
tag: scroll-area
category: Scroll
wave: W1
status: experimental
apg: https://www.w3.org/WAI/ARIA/apg/patterns/landmarks/examples/region.html
---

`<scroll-area>` is the scroller itself: no wrapper, no custom scrollbar. Scrolling, momentum, the keyboard and the scrollbars stay the browser's. The element adds what CSS can't know on its own: whether there is more to scroll at each edge, which way the content is moving, and whether a chat has been scrolled away from its latest message. It publishes all of that as states you style with `:state()`, gives a keyboard stop to an area that has nothing focusable inside, and names its scroll position as the `--scroll` timeline for progress bars and effects.

::demo{title="Activity" height="480"}
```html
<article class="activity" aria-labelledby="activity-title">
  <header>
    <h2 id="activity-title">Activity</h2>
    <span class="badge">Today</span>
  </header>
  <scroll-area aria-labelledby="activity-title">
    <ol role="list">
      <li><span class="avatar" aria-hidden="true">GH</span><p><strong>Grace Hopper</strong> merged <a href="#compiler">Compiler notes</a><time>2 min ago</time></p></li>
      <li><span class="avatar" aria-hidden="true">AL</span><p><strong>Ada Lovelace</strong> commented on <a href="#engine">Engine plans</a><time>12 min ago</time></p></li>
      <li><span class="avatar" aria-hidden="true">KJ</span><p><strong>Katherine Johnson</strong> approved <a href="#trajectory">Trajectory review</a><time>1 hour ago</time></p></li>
      <li><span class="avatar" aria-hidden="true">AT</span><p><strong>Alan Turing</strong> opened <a href="#halting">Halting problem</a><time>3 hours ago</time></p></li>
      <li><span class="avatar" aria-hidden="true">MH</span><p><strong>Margaret Hamilton</strong> pushed to <a href="#guidance">Guidance fixes</a><time>5 hours ago</time></p></li>
      <li><span class="avatar" aria-hidden="true">DR</span><p><strong>Dennis Ritchie</strong> released <a href="#v7">Version 7</a><time>Yesterday</time></p></li>
      <li><span class="avatar" aria-hidden="true">BL</span><p><strong>Barbara Liskov</strong> renamed <a href="#types">Abstract types</a><time>Yesterday</time></p></li>
      <li><span class="avatar" aria-hidden="true">RP</span><p><strong>Radia Perlman</strong> reviewed <a href="#spanning">Spanning tree</a><time>2 days ago</time></p></li>
      <li><span class="avatar" aria-hidden="true">FA</span><p><strong>Frances Allen</strong> closed <a href="#optimizer">Optimizer bugs</a><time>Last week</time></p></li>
    </ol>
  </scroll-area>
</article>
```
```css
.activity {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  inline-size: min(100%, 26rem);
  block-size: 24rem;
  margin-inline: auto;
  border-radius: var(--radius-2xl);
  background: var(--color-bg-surface);
  box-shadow: var(--shadow-border), var(--shadow-2);
}

.activity header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-4) var(--space-5) var(--space-2);
}

.activity h2 { margin: 0; font-size: var(--text-heading); }

.activity scroll-area { padding-inline: var(--space-5); }

.activity ol { margin: 0; padding: 0 0 var(--space-3); list-style: none; }

.activity li {
  display: flex;
  gap: var(--space-3);
  align-items: center;
  padding-block: var(--space-3);
}

.activity li + li { border-block-start: 1px solid var(--color-border-separator); }

.activity p { margin: 0; font-size: var(--text-control); line-height: var(--leading-snug); text-wrap: pretty; }

.activity time { display: block; color: var(--color-text-secondary); font-size: var(--text-caption); }
```
::

Scroll the list: the bottom edge fades while there is more below, and the top edge fades in once you leave the start. Both fades follow the scroll position itself where scroll-driven animations exist, and crossfade on the element's states elsewhere.

## Anatomy

::anatomy{tag="scroll-area"}
```html
<scroll-area aria-label="Recent activity" axis="y">   <!-- the scroller: name it -->
  …any content…                                        <!-- yours: the element writes nothing here -->
</scroll-area>

<button commandfor="chat" command="--jump">Jump to latest</button>              <!-- optional -->
<button commandfor="chat" command="--jump" data-to="start">Back to top</button>  <!-- optional -->
```
::

- **The host scrolls.** The element's mechanics make it `overflow: auto` on its axis: `y` (the default), `x`, or `both`. Give it a size, or let a grid or flex parent size it, as you would any scroller.
- **Two invisible sentinels** in its shadow root, before and after your content, tell it when an edge is in view. They take no space and never catch a pointer.
- **Name it.** When nothing inside can take focus and the content overflows, the area becomes a tab stop, and a focusable region needs a name: `aria-label`, or `aria-labelledby` pointing at a visible heading.

## Examples

### Shelf with peeking cards

`axis="x"` lays the content out in a row and scrolls it sideways. Add scroll snap on your side, and the skin's `scroll-padding-inline` keeps each snapped card a peek away from the edge, so the next one always shows. Swipe on a touch screen, use the scrollbar or a trackpad, or Tab from card to card.

::demo{title="Listen now" device="phone" align="start" padding="0"}
```html
<main class="listen">
  <h1>Listen now</h1>

  <section class="shelf">
    <header>
      <h2 id="recent-title">Recently played</h2>
      <a href="#recent">See all<span class="visually-hidden"> recently played</span></a>
    </header>
    <scroll-area axis="x" aria-labelledby="recent-title">
      <ul role="list">
        <li><a href="#night-drive"><span class="art"></span><strong>Night Drive</strong><span>Coastal Lights</span></a></li>
        <li><a href="#paper-moons"><span class="art"></span><strong>Paper Moons</strong><span>The Quiet Hours</span></a></li>
        <li><a href="#low-tide"><span class="art"></span><strong>Low Tide</strong><span>Marlow &amp; June</span></a></li>
        <li><a href="#golden-hour"><span class="art"></span><strong>Golden Hour</strong><span>Various artists</span></a></li>
        <li><a href="#red-shift"><span class="art"></span><strong>Red Shift</strong><span>Satellite Choir</span></a></li>
        <li><a href="#field-notes"><span class="art"></span><strong>Field Notes</strong><span>Anna Lindqvist</span></a></li>
      </ul>
    </scroll-area>
  </section>

  <section class="shelf">
    <header>
      <h2 id="mixes-title">Made for you</h2>
      <a href="#mixes">See all<span class="visually-hidden"> mixes made for you</span></a>
    </header>
    <scroll-area axis="x" aria-labelledby="mixes-title">
      <ul role="list">
        <li><a href="#focus"><span class="art"></span><strong>Focus mix</strong><span>Updated today</span></a></li>
        <li><a href="#sunday"><span class="art"></span><strong>Slow Sunday</strong><span>Updated Friday</span></a></li>
        <li><a href="#discovery"><span class="art"></span><strong>New to you</strong><span>30 songs</span></a></li>
        <li><a href="#throwback"><span class="art"></span><strong>Throwback</strong><span>Songs from 2016</span></a></li>
        <li><a href="#run"><span class="art"></span><strong>Easy run</strong><span>160 beats a minute</span></a></li>
      </ul>
    </scroll-area>
  </section>
</main>
```
```css
.listen {
  display: grid;
  gap: var(--space-6);
  padding-block: max(var(--space-6), env(safe-area-inset-top, 0px)) var(--space-6);
}

.listen h1 { margin: 0; padding-inline: var(--space-4); font-size: var(--text-display); letter-spacing: var(--tracking-display); }

.shelf {
  --inset: var(--space-4);
  --scroll-fade-size-override: var(--inset);
  --scroll-area-peek-override: var(--inset);
  display: grid;
  gap: var(--space-2);
  min-inline-size: 0;
}

.shelf header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding-inline: var(--inset);
}

.shelf h2 { margin: 0; font-size: var(--text-heading); }

.shelf header a { color: var(--color-text-link); font-size: var(--text-control); font-weight: var(--weight-medium); text-decoration: none; }

.shelf scroll-area {
  container-type: inline-size;
  padding: var(--space-2) var(--inset) var(--space-3);
  scroll-snap-type: x mandatory;
}

.shelf ul { display: flex; gap: var(--space-3); margin: 0; padding: 0; list-style: none; }

/* Two cards across the visible width, so the third peeks by exactly the inset. */
.shelf li { flex: none; inline-size: calc((100cqi - 2 * var(--space-3)) / 2); scroll-snap-align: start; }

.shelf li a { display: grid; gap: 2px; border-radius: var(--radius-xl); color: var(--color-text-primary); text-decoration: none; }

.shelf strong { overflow: hidden; font-size: var(--text-control); font-weight: var(--weight-medium); text-overflow: ellipsis; white-space: nowrap; }

.shelf li a > span:last-child { color: var(--color-text-secondary); font-size: var(--text-caption); }

.shelf .art {
  --hue: 0;
  aspect-ratio: 1;
  margin-block-end: var(--space-2);
  border-radius: var(--radius-xl);
  background: linear-gradient(150deg,
    oklch(from var(--color-accent-solid) 0.78 calc(c * 0.6) calc(h + var(--hue))),
    oklch(from var(--color-accent-solid) 0.48 c calc(h + var(--hue) + 30)));
  outline: 1px solid var(--color-border-image);
  outline-offset: -1px;
  transition: scale var(--duration-press) var(--ease-out);
}

.shelf li:nth-child(3n + 2) .art { --hue: 70; }
.shelf li:nth-child(3n) .art { --hue: 150; }
.shelf + .shelf li .art { --hue: 220; }
.shelf + .shelf li:nth-child(odd) .art { --hue: 300; }
.shelf li a:active .art { scale: var(--press-scale); }
```
::

The [shelf pattern](/patterns/shelf) adds more columns as the row widens.

### Chat that follows new messages

`stick-to-bottom` keeps the latest message in view as messages arrive and as text streams into the last one. Scroll back to read and it stops following: your place holds while new messages keep coming, and the area reports `:state(detached)`. The button after it appears only then; its `--jump` command scrolls back down and follows again. Send a message, then scroll up while the reply streams in.

The button hides again the moment the area follows. If it had focus, move focus into the conversation first, as the script below does on `detachedchange`; otherwise focus falls back to the top of the page.

::demo{title="Streaming reply" device="phone" padding="0"}
```html
<section class="chat" aria-labelledby="chat-title">
  <header>
    <h2 id="chat-title">Assistant</h2>
  </header>
  <div class="chat-body">
    <scroll-area id="conversation" stick-to-bottom role="log" aria-labelledby="chat-title">
      <ol role="list">
        <li data-from="me"><span class="visually-hidden">You: </span>Is the new version out yet?</li>
        <li><span class="visually-hidden">Assistant: </span>Yes, it went out this morning. It should reach every phone by tonight.</li>
        <li data-from="me"><span class="visually-hidden">You: </span>Do I need to do anything to get it?</li>
        <li><span class="visually-hidden">Assistant: </span>No. It installs on its own the next time the app restarts. You can also update from the store page now.</li>
        <li data-from="me"><span class="visually-hidden">You: </span>Great. Can you summarize the release notes?</li>
        <li><span class="visually-hidden">Assistant: </span>The release adds offline drafts, faster search and a new sharing sheet.</li>
        <li data-from="me"><span class="visually-hidden">You: </span>What changed in search?</li>
        <li><span class="visually-hidden">Assistant: </span>Results now appear as you type, ranked by how recently you opened each item. Filters stay when you come back.</li>
        <li data-from="me"><span class="visually-hidden">You: </span>And offline drafts?</li>
        <li><span class="visually-hidden">Assistant: </span>Drafts save on the device while you're offline and sync as soon as you reconnect. When the same draft changed in two places, you keep both versions.</li>
        <li data-from="me"><span class="visually-hidden">You: </span>Does the sharing sheet work with teams?</li>
        <li><span class="visually-hidden">Assistant: </span>Yes. It suggests the people and teams you share with most, and you can copy a link in one step.</li>
      </ol>
    </scroll-area>
    <button type="button" class="jump" commandfor="conversation" command="--jump">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14m-6-6 6 6 6-6"/></svg>
      Jump to latest
    </button>
  </div>
  <form class="composer">
    <label class="visually-hidden" for="draft">Message</label>
    <input id="draft" name="message" value="Anything else in this release?" autocomplete="off">
    <button type="submit" data-variant="solid">Send</button>
  </form>
</section>
```
```css
.chat {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  block-size: 100dvh;
  background: var(--color-bg-surface);
}

.chat header {
  padding: max(var(--space-3), env(safe-area-inset-top, 0px)) var(--space-4) var(--space-3);
  border-block-end: 1px solid var(--color-border-separator);
  text-align: center;
}

.chat h2 { margin: 0; font-size: var(--text-body); }

.chat-body { display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); min-block-size: 0; }

.chat-body > * { grid-area: 1 / 1; }

.chat scroll-area { padding-inline: var(--space-4); }

.chat ol {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: var(--space-2);
  min-block-size: 100%;
  margin: 0;
  padding: var(--space-4) 0;
  list-style: none;
}

.chat li {
  max-inline-size: 80%;
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-2xl);
  border-end-start-radius: var(--radius-sm);
  background: var(--color-bg-sunken);
  font-size: var(--text-control);
  line-height: var(--leading-snug);
  text-wrap: pretty;
}

.chat li[data-from="me"] {
  align-self: end;
  border-end-start-radius: var(--radius-2xl);
  border-end-end-radius: var(--radius-sm);
  background: var(--color-accent-solid);
  color: var(--color-text-on-accent);
}

/* The area's edge fade makes it a stacking context: the button needs a level above it. */
.jump {
  z-index: 1;
  align-self: end;
  justify-self: center;
  gap: var(--space-2);
  margin-block-end: var(--space-3);
  border-radius: var(--radius-full);
  box-shadow: var(--shadow-3), var(--shadow-border);
  visibility: hidden;
  opacity: 0;
  translate: 0 var(--space-2);
  transition: opacity 150ms var(--ease-out), translate 150ms var(--ease-out), visibility 0s 150ms;
}

.jump svg { inline-size: 1.125rem; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }

/* Shown only while the person reads back. */
scroll-area:state(detached) + .jump {
  visibility: visible;
  opacity: 1;
  translate: none;
  transition: opacity var(--duration-menu) var(--ease-out), translate var(--duration-menu) var(--ease-out), visibility 0s;
}

@media (prefers-reduced-motion: reduce) {
  .jump { translate: none; }
}

.composer {
  display: flex;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-4) max(var(--space-5), env(safe-area-inset-bottom, 0px));
  border-block-start: 1px solid var(--color-border-separator);
}

.composer input { flex: 1; min-inline-size: 0; }
```
```js
const conversation = document.getElementById('conversation')
const list = conversation.querySelector('ol')
const form = document.querySelector('.composer')
const jump = document.querySelector('.jump')
const reply = 'Two smaller things. Notifications can now be grouped by project, and the app starts about a third faster on older phones. Both came from feedback in the beta, and the full list is in the release notes, with a short video for each change.'

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** A message with its sender for screen readers: on screen, color and side show who wrote it. */
function message(sender, text = '') {
  const item = document.createElement('li')
  const name = document.createElement('span')
  name.className = 'visually-hidden'
  name.textContent = `${sender}: `
  item.append(name, text)
  return item
}

// The button hides once the area follows again: if it had focus, keep focus in the conversation.
conversation.addEventListener('detachedchange', (event) => {
  if (event.detail.detached || document.activeElement !== jump) return
  // The log is focusable while it has nothing focusable inside; otherwise go to the field.
  const target = conversation.hasAttribute('tabindex') ? conversation : form.message
  target.focus({ preventScroll: true })
})

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  const text = form.message.value.trim()
  if (!text) return
  const mine = message('You', text)
  mine.dataset.from = 'me'
  list.append(mine)
  form.message.value = ''
  // Sending always returns to the latest; reaching the end follows again.
  conversation.scrollTo({ top: conversation.scrollHeight, behavior: 'instant' })

  await wait(500)
  const answer = message('Assistant')
  list.append(answer)
  const words = reply.split(' ')
  for (const [index, word] of words.entries()) {
    answer.append(index ? ` ${word}` : word)
    await wait(90)
  }
  form.message.value = 'Thanks!'
})
```
::

`role="log"` makes screen readers announce new messages politely. The [chat scroller pattern](/patterns/chat-scroller) adds the composer and message grouping.

### Bars that minimize

The area reports which way its content moves: `:state(direction-down)` and `:state(direction-up)` (or `-left` and `-right` for `axis="x"`, which follow the reading direction). The direction flips only after 8px of travel the other way, so jitter and elastic overscroll never make a bar flicker. Here the header slides away while you read down and comes back as soon as you scroll up or reach the end.

::demo{title="Minimizing header" device="phone" padding="0"}
```html
<div class="screen">
  <header class="bar">
    <strong>Field notes</strong>
    <button type="button" data-variant="ghost" data-size="sm">Share</button>
  </header>
  <scroll-area aria-label="Article">
    <article>
      <h1>How cities learn to cool down</h1>
      <p>Cities are learning to cool themselves. Where streets once shed heat into the night, planners now plant trees that shade the pavement by noon and let the breeze through after dark.</p>
      <p>The first step is measuring. Sensors on lamp posts log the temperature every minute, and the maps they build show where the heat pools: car parks, wide roads, roofs without plants.</p>
      <p>The second is surfaces. Light-colored roofs reflect more of the sun, and porous paving lets rain soak in and evaporate, which cools the air above it.</p>
      <p>The third is water. Small fountains, open channels and misting stations take the edge off the hottest afternoons, and they bring people outside when the day turns mild.</p>
      <p>None of this is new. Old towns in hot climates built narrow streets, thick walls and shaded courtyards for the same reasons. What changed is the data, and the will to use it.</p>
      <p>The results add up. Neighborhoods with a third of their streets shaded run several degrees cooler on summer nights, and that is when heat does the most harm.</p>
      <h2>What it costs</h2>
      <p>A street tree costs less than a parking meter over its life, and it pays back in lower cooling bills for the buildings it shades.</p>
      <p>Light roofs cost almost nothing when a roof is due for repair anyway. The city now asks for them in every new permit.</p>
      <p>Water is the hardest part. Fountains need upkeep, so the program favors channels that fill with rain and dry out in winter.</p>
      <h2>What comes next</h2>
      <p>Next summer, three more districts join the program, and the sensor maps go public so anyone can see where the next tree should go.</p>
      <p>Schools come first. Playgrounds are among the hottest places in the city, and children feel heat sooner than adults.</p>
      <p>Bus stops follow. A roof, a tree or a misting pole at every stop on the busiest routes, so waiting outside stays bearable in August.</p>
      <p>The planners' goal is modest: no street more than five minutes' walk from shade. They expect to reach it within ten years.</p>
    </article>
  </scroll-area>
</div>
```
```css
.screen { display: grid; block-size: 100dvh; overflow: hidden; }

.screen > * { grid-area: 1 / 1; }

.bar {
  z-index: 1;
  align-self: start;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: max(var(--space-2), env(safe-area-inset-top, 0px)) var(--space-2) var(--space-2) var(--space-4);
  border-block-end: var(--bar-border-width) solid var(--color-border-separator);
  background: var(--material-glass);
  backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate));
  box-shadow: var(--glass-edge);
}

/* Away while reading down, back on the way up, at the end, and whenever keyboard focus
   reaches it. While away it lets taps through to the article. */
.screen:has(> scroll-area:state(direction-down):not(:state(at-end))) > .bar:not(:has(:focus-visible)) {
  translate: 0 -100%;
  pointer-events: none;
}

@media (prefers-reduced-motion: no-preference) {
  .bar { transition: translate var(--duration-menu) var(--ease-out); }
}

@media (prefers-reduced-motion: reduce) {
  .bar { transition: opacity var(--duration-hover) ease; }
  .screen:has(> scroll-area:state(direction-down):not(:state(at-end))) > .bar:not(:has(:focus-visible)) { translate: none; opacity: 0; }
}

.screen scroll-area { padding: 4.5rem var(--space-5) var(--space-8); scroll-padding-block-start: 4.5rem; }

.screen h1 { margin: 0 0 var(--space-4); font-size: var(--text-title); line-height: var(--leading-title); text-wrap: balance; }

.screen h2 { margin: var(--space-6) 0 var(--space-2); font-size: var(--text-heading); }

.screen p { margin-block: 0 var(--space-4); text-wrap: pretty; }
```
::

The [minimizing tab bar](/patterns/minimizing-tab-bar) applies the same states to a floating tab bar, and the [sticky header](/patterns/sticky-header) moves a large title into its bar with `:state(scrolled)`.

### Reading progress

The area names its scroll position as the `--scroll` timeline. Any element inside it can run a CSS animation on it: here a bar at the top grows as you read. Give the animation a fill mode (`both`).

In browsers without scroll-driven animations (Firefox), `animation-timeline` doesn't parse, so repeat it in the custom property `--animation-timeline: --scroll`: the element then scrubs that animation from the scroll position, and the same CSS works everywhere. Other animations inside the area, such as a `view()` reveal, are left alone.

::demo{title="Reading progress" height="440"}
```html
<article class="reader">
<scroll-area data-fade="end" aria-labelledby="notes-title">
  <div class="progress" aria-hidden="true"></div>
  <h2 id="notes-title">Release notes</h2>
  <p>This release focuses on speed and on working without a connection. Every change below came from feedback during the beta.</p>
  <h3>Offline drafts</h3>
  <p>Drafts save on your device while you're offline and sync as soon as you reconnect. When the same draft changed in two places, you keep both versions and choose.</p>
  <h3>Search as you type</h3>
  <p>Results appear with the first letter and are ranked by how recently you opened each item. Filters stay in place when you come back to search.</p>
  <h3>Sharing</h3>
  <p>The sharing sheet suggests the people and teams you share with most. Copy a link in one step, or choose who can edit.</p>
  <h3>Faster start</h3>
  <p>The app starts about a third faster on older phones, and it no longer loads images you haven't scrolled to yet.</p>
  <h3>Fixes</h3>
  <p>Notifications no longer arrive twice after a restart, and long file names no longer push buttons off the screen.</p>
</scroll-area>
</article>
```
```css
/* The card is a wrapper: the area's end fade would mask a shadow on the area itself. */
.reader {
  display: grid;
  block-size: 22rem;
  inline-size: min(100%, 36rem);
  margin-inline: auto;
  overflow: clip;
  border-radius: var(--radius-2xl);
  background: var(--color-bg-surface);
  box-shadow: var(--shadow-border), var(--shadow-2);
}

/* data-fade="end": the progress bar sits at the top edge, which must not fade. */
.reader scroll-area { padding: 0 var(--space-6) var(--space-6); }

.progress {
  position: sticky;
  inset-block-start: 0;
  z-index: 1;
  block-size: 3px;
  margin-inline: calc(var(--space-6) * -1);
  margin-block-end: var(--space-5);
  background: var(--color-accent-solid);
  transform-origin: 0 50%;
  animation: reading-progress linear both;
  animation-timeline: --scroll;
  /* Read by the element where animation-timeline isn't supported (Firefox). */
  --animation-timeline: --scroll;
}

.progress:dir(rtl) { transform-origin: 100% 50%; }

@keyframes reading-progress {
  from { scale: 0 1; }
  to { scale: 1 1; }
}

.reader h2 { margin: 0 0 var(--space-2); }
.reader h3 { margin: var(--space-5) 0 var(--space-1); font-size: var(--text-body); }
.reader p { margin: 0; max-inline-size: 60ch; color: var(--color-text-secondary); text-wrap: pretty; }
```
::

For a bar outside the area, share the name with a common ancestor: `timeline-scope: --scroll`.

### Both axes

`axis="both"` scrolls a wide and tall surface, such as a table or a map. Overflow is reported per axis (`overflow-x`, `overflow-y`); the edge and direction states follow the vertical axis, and the skin fades only the vertical edges. Let a column cut at the inline edge, as here, so it's clear there is more to the side.

::demo{title="Monthly visits" height="380"}
```html
<div class="table-card">
<scroll-area axis="both" data-fade="end" aria-label="Monthly visits by region">
  <table>
    <thead>
      <tr><th scope="col">Region</th><th scope="col">Jan</th><th scope="col">Feb</th><th scope="col">Mar</th><th scope="col">Apr</th><th scope="col">May</th><th scope="col">Jun</th><th scope="col">Jul</th><th scope="col">Aug</th><th scope="col">Sep</th></tr>
    </thead>
    <tbody>
      <tr><th scope="row">North</th><td>1,685</td><td>1,816</td><td>1,947</td><td>2,078</td><td>1,309</td><td>1,440</td><td>1,571</td><td>1,702</td><td>1,833</td></tr>
      <tr><th scope="row">North east</th><td>1,270</td><td>1,401</td><td>1,532</td><td>1,663</td><td>1,794</td><td>1,925</td><td>2,056</td><td>1,287</td><td>1,418</td></tr>
      <tr><th scope="row">East</th><td>1,588</td><td>1,719</td><td>1,850</td><td>1,981</td><td>1,212</td><td>1,343</td><td>1,474</td><td>1,605</td><td>1,736</td></tr>
      <tr><th scope="row">South east</th><td>1,190</td><td>1,321</td><td>1,452</td><td>1,583</td><td>1,714</td><td>1,845</td><td>1,976</td><td>1,207</td><td>1,338</td></tr>
      <tr><th scope="row">South</th><td>1,742</td><td>1,873</td><td>1,104</td><td>1,235</td><td>1,366</td><td>1,497</td><td>1,628</td><td>1,759</td><td>1,890</td></tr>
      <tr><th scope="row">South west</th><td>1,356</td><td>1,487</td><td>1,618</td><td>1,749</td><td>1,880</td><td>1,111</td><td>1,242</td><td>1,373</td><td>1,504</td></tr>
      <tr><th scope="row">West</th><td>1,927</td><td>1,158</td><td>1,289</td><td>1,420</td><td>1,551</td><td>1,682</td><td>1,813</td><td>1,944</td><td>1,175</td></tr>
      <tr><th scope="row">North west</th><td>1,463</td><td>1,594</td><td>1,725</td><td>1,856</td><td>1,987</td><td>1,218</td><td>1,349</td><td>1,480</td><td>1,611</td></tr>
      <tr><th scope="row">Center</th><td>2,104</td><td>2,235</td><td>1,466</td><td>1,597</td><td>1,728</td><td>1,859</td><td>1,990</td><td>1,221</td><td>1,352</td></tr>
      <tr><th scope="row">Islands</th><td>812</td><td>943</td><td>1,074</td><td>1,205</td><td>1,336</td><td>1,467</td><td>1,598</td><td>1,729</td><td>1,860</td></tr>
    </tbody>
  </table>
</scroll-area>
</div>
```
```css
.table-card {
  display: grid;
  block-size: 18rem;
  inline-size: min(100%, 34rem);
  margin-inline: auto;
  overflow: clip;
  border-radius: var(--radius-xl);
  background: var(--color-bg-surface);
  box-shadow: var(--shadow-border);
}

.table-card table { border-collapse: separate; border-spacing: 0; font-size: var(--text-control); font-variant-numeric: tabular-nums; white-space: nowrap; }

.table-card th, .table-card td { padding: var(--space-2) var(--space-4); border-block-end: 1px solid var(--color-border-separator); text-align: end; text-wrap: nowrap; }

.table-card thead th { position: sticky; inset-block-start: 0; z-index: 1; background: var(--color-bg-surface); color: var(--color-text-secondary); font-weight: var(--weight-medium); }

.table-card tbody th { position: sticky; inset-inline-start: 0; background: var(--color-bg-surface); font-weight: var(--weight-medium); text-align: start; }

.table-card thead th:first-child { inset-inline-start: 0; z-index: 2; text-align: start; }
```
::

### In a framework

It's a native element, so frameworks pass attributes and listen to its events as they would for a `<div>`:

```vue [Conversation.vue]
<script setup lang="ts">
import { ref } from 'vue'
import Message from './Message.vue'

defineProps<{ messages: { id: string; text: string }[] }>()
const detached = ref(false)
</script>

<template>
  <scroll-area id="thread" stick-to-bottom role="log" aria-label="Conversation"
               @detachedchange="detached = $event.detail.detached">
    <Message v-for="message in messages" :key="message.id" :message />
  </scroll-area>
  <button v-if="detached" commandfor="thread" command="--jump">Jump to latest</button>
</template>
```

## API

::api{tag="scroll-area"}
::

## Styling

States describe the main axis: vertical for `axis="y"` and `axis="both"`, horizontal for `axis="x"`.

| State | When |
| --- | --- |
| `:state(overflow-x)`, `:state(overflow-y)` | the content is larger than the area on that axis |
| `:state(at-start)`, `:state(at-end)` | the first or last line of the content is in view; both when nothing overflows |
| `:state(scrolled)` | the content has left the start: the moment a sticky bar gets its edge |
| `:state(scrolling)` | from the first scroll event until the scroll settles |
| `:state(direction-up)`, `:state(direction-down)` | the last direction of vertical travel, after 8px |
| `:state(direction-left)`, `:state(direction-right)` | the same on the inline axis (`axis="x"`) |
| `:state(detached)` | `stick-to-bottom` only: the person scrolled away from the latest content |

The `--scroll` timeline covers the main axis. The parts `sentinel-start` and `sentinel-end` are the invisible edge markers; you don't need to style them.

The default skin gives the area thin scrollbars in the neutral palette, edge fades where there is more to scroll, a focus ring when the area itself has focus, and a peek-sized `scroll-padding-inline` for rows. Change them with these properties, on the area or any ancestor:

| Property | Default | What |
| --- | --- | --- |
| `--scroll-fade-size-override` | `var(--space-6)` | length of the edge fades |
| `--scroll-area-peek-override` | `var(--space-6)` | how far the next card shows past a sideways edge |
| `--scroll-area-gutter-override` | `auto` | `scrollbar-gutter`; `stable` reserves room for classic scrollbars |
| `--scroll-area-thumb-override`, `--scroll-area-track-override` | `var(--color-border-strong)`, `transparent` | scrollbar colors |

`data-fade="end"` fades only the end edge, which keeps a sticky header at the top crisp; `data-fade="start"` fades only the start, and `data-fade="none"` turns fades off.

::callout{tone="info" title="Fades are a mask"}
The fades mask everything the area paints, so put borders, shadows and backgrounds on a wrapper, not on the area. A mask also makes the area a stacking context: anything you lay over it, such as a "Jump to latest" button, needs a `z-index`.
::

In Chromium you can also style descendants with scroll-state container queries. Add `container-type: scroll-state` to the area, then query it with `@container scroll-state(scrollable: bottom)`. The states above work in every browser.

## Accessibility

::keyboard-map
---
keys:
  - keys: [Tab]
    action: Moves focus into the area when nothing inside it can take focus, then on to the next control.
  - keys: [ArrowUp, ArrowDown]
    action: Scrolls a little at a time while the area has focus.
  - keys: [ArrowLeft, ArrowRight]
    action: Scrolls sideways (axis="x" and axis="both").
  - keys: [PageUp, PageDown, Space]
    action: Scrolls by about one screen.
  - keys: [Home, End]
    action: Scrolls to the start or the end.
---
::

- **Keyboard scrolling is the browser's.** When the content has links or buttons, Tab reaches them and the browser scrolls each into view; the skin's `scroll-padding` keeps them clear of the fades. When it has nothing focusable and overflows, the element sets `tabindex="0"` on itself, so the arrow keys work in every browser, and removes it once the content fits or gains a control. If the area has focus at that moment, it waits until focus moves on, so focus never falls back to the page. Your own `tabindex` is never changed.
- **A focusable area needs a name.** The element announces as a region with its name, and warns in development when an area becomes focusable without one.
- **Chats and logs** take `role="log"`: new messages are announced politely. `stick-to-bottom` never moves content while a finger or a mouse button holds the area.
- **Reduced motion:** `--jump` scrolls instantly under `prefers-reduced-motion`, and whenever a key activated the button. The fades only change opacity, so they stay.
- **Forced colors and more contrast:** the fades turn off, so text at the edges keeps its full contrast. In forced colors the scrollbars also take the system colors.
- **Bars that hide** must come back when keyboard focus reaches them (`:has(:focus-visible)`), and let taps through while away (`pointer-events: none`), as the minimizing header above does.

## Platform

::tiers{tag="scroll-area"}
::

Without scroll-driven animations (Firefox), the fades crossfade on the states and the element scrubs the `--scroll` animations that repeat their timeline in `--animation-timeline`. Without scroll anchoring (Safari before 27), a stick-to-bottom area still follows new content: it pins to the end after layout and before paint.

## Patterns

::pattern-grid{category="scroll"}
::
