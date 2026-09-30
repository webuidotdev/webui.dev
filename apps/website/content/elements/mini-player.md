---
title: Mini player
description: Pops a video, a timer or a chat out into an always-on-top picture-in-picture window, or into a floating card you can throw between the corners where windows are unavailable.
tag: mini-player
category: Lab
wave: Lab
status: experimental
apg: https://www.w3.org/WAI/ARIA/apg/patterns/landmarks/examples/region.html
---

`<mini-player>` lets people keep something in view while they do something else: a video while they read, a timer while they work in another tab, a live chat while they browse. Where the browser has Document Picture-in-Picture (Chrome and Edge on desktop, Firefox 151), `--pop-out` moves your content into a small window that stays on top of every other window, and closing that window brings it back. Everywhere else, and inside frames like the demos on this page, the element itself floats as a card in a corner of the page. Drag it, throw it at another corner, or move it with the arrow keys. Your markup is the player: the element moves it and never restyles it.

::demo{title="Watch" height="560" fit="viewport" align="start" padding="0"}
```html
<article class="watch">
  <div class="watch-frame">
    <p class="watch-away">Playing in the mini player</p>
    <mini-player id="harbor" aria-label="Harbor at dawn">
      <div class="screen" data-playing>
        <div class="screen-art" aria-hidden="true"></div>
        <span class="screen-live">Live</span>
        <div class="screen-bar">
          <button type="button" class="screen-button" data-play aria-label="Pause">
            <svg class="icon-pause" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M8.5 5.5v13M15.5 5.5v13"/></svg>
            <svg class="icon-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.2v13.6L18.6 12z" fill="currentColor"/></svg>
          </button>
          <span class="screen-title">Harbor at dawn</span>
          <button type="button" class="screen-button when-inline" commandfor="harbor" command="--pop-out" aria-label="Open mini player">
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><rect x="12" y="11.5" width="7" height="5" rx="1" fill="currentColor" stroke="none"/></svg>
          </button>
          <button type="button" class="screen-button when-out" commandfor="harbor" command="--pop-in" aria-label="Back to the page">
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><path d="m15.5 8.5-5 5M10.5 9.5v4h4"/></svg>
          </button>
        </div>
      </div>
      <div slot="placeholder">
        <p>Playing in a picture-in-picture window.</p>
        <button type="button" commandfor="harbor" command="--pop-in">Bring it back</button>
      </div>
    </mini-player>
  </div>
  <div class="watch-text">
    <h2>Harbor at dawn</h2>
    <p class="watch-meta">Live from the north pier · 1,284 watching</p>
    <p>The fishing boats leave around five, when the light over the breakwater turns from blue to amber. Pop the stream out and keep reading: it follows you down the page.</p>
    <h3>Up next</h3>
    <ol class="watch-next">
      <li><strong>Market hall opens</strong><span>6:30 · Main square</span></li>
      <li><strong>Ferry to the islands</strong><span>7:15 · Terminal B</span></li>
      <li><strong>Lighthouse at low tide</strong><span>8:00 · South point</span></li>
      <li><strong>Net menders</strong><span>9:10 · Old docks</span></li>
    </ol>
  </div>
</article>
```
```css
/* The page scrolls inside the demo (35rem tall), so the floating card stays in view. */
.watch { display: grid; align-content: start; gap: var(--space-5); block-size: 35rem; overflow-y: auto; padding: var(--space-5) max(var(--space-5), calc((100% - 44rem) / 2)); }

/* The frame keeps the player's place, so the page doesn't jump when the player floats. */
.watch-frame { display: grid; aspect-ratio: 16 / 9; border-radius: var(--radius-2xl); background: var(--color-bg-sunken); }
.watch-frame > * { grid-area: 1 / 1; }
.watch-away { place-self: center; margin: 0; color: var(--color-text-secondary); font-size: var(--text-control); visibility: hidden; }
.watch-frame:has(mini-player:state(floating)) .watch-away { visibility: visible; }
.watch-frame mini-player > [slot="placeholder"] { block-size: 100%; }

/* The "video": a painted harbor at sunrise, so this page needs no media file. */
.screen { position: relative; aspect-ratio: 16 / 9; overflow: clip; border-radius: var(--radius-2xl); color: white; background: oklch(0.3 0.05 245); }
mini-player:is(:state(floating), :state(window)) .screen { border-radius: 0; }
.screen-art { position: absolute; inset: 0; background:
  radial-gradient(22% 30% at 50% 58%, oklch(0.93 0.12 85), transparent 70%),
  radial-gradient(60% 45% at 50% 60%, oklch(0.78 0.14 50 / 0.8), transparent 75%),
  linear-gradient(oklch(0.5 0.08 265), oklch(0.74 0.11 40) 57%, oklch(0.44 0.07 235) 60%, oklch(0.24 0.05 245)); }
.screen-art::after { content: ""; position: absolute; inset: 60% -10% 0; background: repeating-linear-gradient(oklch(1 0 0 / 0.16) 0 1px, transparent 1px 7px); mask-image: linear-gradient(black, transparent); }
@media (prefers-reduced-motion: no-preference) {
  .screen-art::after { animation: harbor-swell 5s ease-in-out infinite alternate; }
}
.screen:not([data-playing]) .screen-art::after { animation-play-state: paused; }
@keyframes harbor-swell { to { translate: 4% 3px; } }

.screen-live { position: absolute; inset-block-start: var(--space-3); inset-inline-start: var(--space-3); padding: 0.125rem var(--space-2); border-radius: var(--radius-sm); background: var(--color-danger-solid); color: var(--color-text-on-danger); font-size: var(--text-caption); font-weight: var(--weight-semibold); letter-spacing: var(--tracking-caps); text-transform: uppercase; }
.screen-bar { position: absolute; inset: auto 0 0; display: flex; align-items: center; gap: var(--space-2); padding: var(--space-6) var(--space-3) var(--space-3); background: linear-gradient(transparent, oklch(0 0 0 / 0.55)); }
.screen-title { flex: 1; min-inline-size: 0; overflow: hidden; font-weight: var(--weight-semibold); text-overflow: ellipsis; white-space: nowrap; }
.screen-button { inline-size: 2.5rem; block-size: 2.5rem; min-block-size: 0; padding: 0; border: 0; border-radius: var(--radius-full); background: oklch(1 0 0 / 0.18); backdrop-filter: blur(12px); color: inherit; }
.screen-button svg { inline-size: 1.25rem; block-size: 1.25rem; margin: auto; }
.screen[data-playing] .icon-play, .screen:not([data-playing]) .icon-pause { display: none; }
@media (hover: hover) { .screen-button:hover { background: oklch(1 0 0 / 0.28); } }

/* The pop-out button shows in the page, the pop-in button everywhere else. */
mini-player:is(:state(floating), :state(window)) .when-inline,
mini-player:not(:state(floating), :state(window)) .when-out { display: none; }

.watch-text h2 { margin: 0; font-size: var(--text-title); text-wrap: balance; }
.watch-text h3 { margin-block: var(--space-6) var(--space-2); font-size: var(--text-heading); }
.watch-meta { margin-block: var(--space-1) var(--space-3); color: var(--color-text-secondary); font-size: var(--text-control); }
.watch-next { display: grid; margin: 0; padding: 0; list-style: none; }
.watch-next li { display: flex; justify-content: space-between; gap: var(--space-3); padding-block: var(--space-3); border-block-start: 1px solid var(--color-border-separator); }
.watch-next span { color: var(--color-text-secondary); font-variant-numeric: tabular-nums; }
```
```js
const screen = document.querySelector('.screen')
const play = document.querySelector('[data-play]')
play.addEventListener('click', () => {
  const playing = screen.toggleAttribute('data-playing')
  play.setAttribute('aria-label', playing ? 'Pause' : 'Play')
})
```
::

## Anatomy

::anatomy{tag="mini-player"}
```html
<mini-player id="player">         <!-- inline, floating or in the window -->
  <button data-part="handle"></button>  <!-- optional: grabber; or a header with data-part="handle" -->
  <video src="…"></video>          <!-- your content: it moves into the window and back -->
  <button commandfor="player" command="--pop-in">Back to page</button>
  <div slot="placeholder">…</div>  <!-- optional: shown in the page while the content is in the window -->
</mini-player>
<button commandfor="player" command="--toggle" aria-pressed="false">Open mini player</button>
```
::

- **Your content** is every child except the placeholder. In the window it sits inside a stand-in `<mini-player>` with the same attributes and id, so your selectors and `commandfor` buttons keep working there.
- **The handle** is optional. Without one, the floating card drags from anywhere except its controls (links, buttons, fields, media with `controls`, anything with `data-no-drag`). With one, only the handle drags. A `<button>` handle is a grabber: a click sends the card to the next corner, and it's hidden unless the card floats. A grabber without a name is named "Move to the next corner".
- **A `--toggle` button** reports `aria-pressed` once the element is active. Write `aria-pressed="false"` in the markup so it is announced as a toggle from the start.
- **The placeholder** fills the player's place while the content is in the window, typically with a button that brings it back.

## Examples

### Timer pop-out

A picture-in-picture window stays above every other window, even when the person switches tabs or apps, which makes it the right home for a timer. Here the demo runs in a frame, where browsers don't allow windows, so the card floats; on a regular page in Chrome, Edge or Firefox, the same markup opens a window 280 by 200 pixels. The grabber at the top drags the card, and a click on it moves the card to the next corner. The "Pop out" button hides once the card floats, so keyboard focus moves to the grabber.

::demo{title="Focus timer" height="440"}
```html
<mini-player id="focus" width="280" height="200" aria-label="Focus timer">
  <button type="button" data-part="handle" commandfor="focus" command="--corner" aria-label="Move to the next corner"></button>
  <div class="focus">
    <p class="focus-label">Focus · Draft the release notes</p>
    <span class="focus-clock" role="timer">25:00</span>
    <progress class="focus-progress" max="1500" value="0" aria-label="Session progress"></progress>
    <div class="focus-actions">
      <button type="button" data-variant="solid" data-start>Start</button>
      <button type="button" class="when-inline" commandfor="focus" command="--pop-out">Pop out</button>
      <button type="button" class="when-out" commandfor="focus" command="--pop-in">Back to the page</button>
    </div>
  </div>
</mini-player>
```
```css
/* In the page only: floating, the skin draws the card and sizes it from width and height. */
#focus:not(:state(floating), :state(window)) { inline-size: min(100%, 20rem); margin-inline: auto; border-radius: var(--radius-2xl); background: var(--color-bg-surface); box-shadow: var(--shadow-border); }
.focus { display: grid; justify-items: center; gap: var(--space-2); padding: var(--space-6) var(--space-5) var(--space-5); }
.focus-label { margin: 0; color: var(--color-text-secondary); font-size: var(--text-caption); }
.focus-clock { font-size: var(--text-display); font-weight: var(--weight-semibold); font-variant-numeric: tabular-nums; letter-spacing: var(--tracking-display); line-height: var(--leading-display); }
.focus-progress { inline-size: 100%; }
.focus-actions { display: flex; gap: var(--space-2); margin-block-start: var(--space-2); }
mini-player:is(:state(floating), :state(window)) .when-inline,
mini-player:not(:state(floating), :state(window)) .when-out { display: none; }
```
```js
const clock = document.querySelector('.focus-clock')
const progress = document.querySelector('.focus-progress')
const start = document.querySelector('[data-start]')
const total = 25 * 60 * 1000
let left = total
let end = 0
let timer = 0

const render = () => {
  const seconds = Math.ceil(left / 1000)
  clock.textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
  progress.value = (total - left) / 1000
}

const stop = (label) => {
  clearInterval(timer)
  timer = 0
  start.textContent = label
}

start.addEventListener('click', () => {
  if (timer) return stop('Resume')
  if (left === 0) left = total
  end = Date.now() + left
  // Timers in background tabs slow down: read the clock, don't count ticks.
  timer = setInterval(() => {
    left = Math.max(0, end - Date.now())
    render()
    if (left === 0) stop('Start again')
  }, 250)
  start.textContent = 'Pause'
})
```
::

### Live chat pop-out

The header is the handle while the chat floats, so the messages scroll and the field types as usual; in the page, the header is plain and scrolls the page like any other. Event listeners, the field's text and the scroll position move with the content. `popchange` tells the page where the chat went: here it keeps the newest message in view after each move, and new messages arrive only while the chat is out, so the page doesn't announce a stream nobody asked for.

::demo{title="Live chat" height="560"}
```html
<mini-player id="chat" width="340" height="440" aria-label="Live chat">
  <section class="chat" aria-labelledby="chat-title">
    <header class="chat-head" data-part="handle">
      <span class="chat-dot" aria-hidden="true"></span>
      <h3 id="chat-title">Live chat</h3>
      <span class="chat-count">1.2k watching</span>
      <button type="button" class="when-inline" data-variant="ghost" data-size="sm" commandfor="chat" command="--pop-out" aria-label="Pop out the chat">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><rect x="12" y="11.5" width="7" height="5" rx="1" fill="currentColor" stroke="none"/></svg>
      </button>
      <button type="button" class="when-out" data-variant="ghost" data-size="sm" commandfor="chat" command="--pop-in" aria-label="Back to the page">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><path d="m15.5 8.5-5 5M10.5 9.5v4h4"/></svg>
      </button>
    </header>
    <div class="chat-log" role="log" aria-label="Messages">
      <ol>
        <li><b>Maya</b> Is the pier camera back?</li>
        <li><b>Jonas</b> Since five. The light is unreal today.</li>
        <li><b>Priya</b> First boat just left 🎣</li>
      </ol>
    </div>
    <form class="chat-form">
      <input name="message" aria-label="Message" placeholder="Say something" autocomplete="off" required>
      <button type="submit" data-variant="solid">Send</button>
    </form>
  </section>
  <div slot="placeholder">
    <p>The chat is open in a window.</p>
    <button type="button" commandfor="chat" command="--pop-in">Bring it back</button>
  </div>
</mini-player>
```
```css
#chat:not(:state(floating), :state(window)) { inline-size: min(100%, 24rem); margin-inline: auto; }
.chat { display: grid; grid-template-rows: auto 1fr auto; block-size: 28rem; overflow: clip; border-radius: var(--radius-2xl); background: var(--color-bg-surface); box-shadow: var(--shadow-border); }
#chat:is(:state(floating), :state(window)) .chat { block-size: 100%; border-radius: 0; box-shadow: none; }
#chat:state(window) .chat { block-size: 100dvh; }
.chat-head { display: flex; align-items: center; gap: var(--space-2); padding: var(--space-2) var(--space-2) var(--space-2) var(--space-4); border-block-end: 1px solid var(--color-border-separator); }
.chat-head h3 { margin: 0; font-size: var(--text-control); }
.chat-dot { inline-size: 0.5rem; block-size: 0.5rem; border-radius: var(--radius-full); background: var(--color-danger-solid); }
.chat-count { margin-inline-end: auto; color: var(--color-text-secondary); font-size: var(--text-caption); }
.chat-head button { inline-size: 2.25rem; padding: 0; }
.chat-head svg { inline-size: 1.125rem; block-size: 1.125rem; margin: auto; }
.chat-log { padding: var(--space-3) var(--space-4); overflow: auto; overscroll-behavior: contain; font-size: var(--text-control); }
.chat-log ol { display: grid; align-content: start; gap: var(--space-2); margin: 0; padding: 0; list-style: none; }
.chat-log b { margin-inline-end: var(--space-1); }
mini-player:is(:state(floating), :state(window)) .when-inline,
mini-player:not(:state(floating), :state(window)) .when-out { display: none; }
.chat-form { display: flex; gap: var(--space-2); padding: var(--space-3); border-block-start: 1px solid var(--color-border-separator); }
.chat-form input { flex: 1; min-inline-size: 0; }
#chat > [slot="placeholder"] { min-block-size: 28rem; }
```
```js
const player = document.getElementById('chat')
const log = document.querySelector('.chat-log')
const list = log.querySelector('ol')
const form = document.querySelector('.chat-form')
const lines = [['Sam', 'Ferry horn!'], ['Ines', 'Watching from Lisbon ☀️'], ['Maya', 'The gulls are loud today'], ['Theo', 'Is that the red trawler again?']]
let next = 0

const say = (name, text) => {
  const pinned = log.scrollHeight - log.scrollTop - log.clientHeight < 24
  const item = document.createElement('li')
  const who = document.createElement('b')
  who.textContent = name
  item.append(who, ` ${text}`)
  list.append(item)
  if (pinned) log.scrollTop = log.scrollHeight
}

// Other people's messages arrive only while the chat is out, so the page isn't a stream of announcements.
let incoming = 0
player.addEventListener('popchange', (event) => {
  clearInterval(incoming)
  incoming = event.detail.mode === 'inline' ? 0 : setInterval(() => say(...lines[next++ % lines.length]), 4000)
})
form.addEventListener('submit', (event) => {
  event.preventDefault()
  say('You', form.message.value)
  form.reset()
  log.scrollTop = log.scrollHeight
})
// The chat moved: keep the newest message in view.
player.addEventListener('popchange', () => requestAnimationFrame(() => (log.scrollTop = log.scrollHeight)))
```
::

### Throw it on a phone

Phones have no picture-in-picture windows for pages, so the card floats. Drag it and let go: it lands in the corner your throw points at, not the nearest one to your finger, and it springs there at the speed you let go. Touch it while it flies and it stops under your finger. It keeps clear of the notch and the home indicator. A page behind the card still scrolls.

::demo{title="Clips" device="phone" scheme="dark" align="start" padding="0"}
```html
<main class="clips">
  <div class="clips-frame">
    <p class="clips-away">Playing in the mini player</p>
    <mini-player id="clip" prefer="floating" aria-label="Net menders">
      <div class="screen" data-playing>
        <div class="screen-art" aria-hidden="true"></div>
        <div class="screen-bar">
          <span class="screen-title">Net menders</span>
          <button type="button" class="screen-button when-inline" commandfor="clip" command="--pop-out" aria-label="Open mini player">
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><rect x="12" y="11.5" width="7" height="5" rx="1" fill="currentColor" stroke="none"/></svg>
          </button>
          <button type="button" class="screen-button when-out" commandfor="clip" command="--pop-in" aria-label="Back to the page">
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><path d="m15.5 8.5-5 5M10.5 9.5v4h4"/></svg>
          </button>
        </div>
      </div>
    </mini-player>
  </div>
  <h2>Net menders</h2>
  <p>Twine, a wooden needle and forty years of practice. Pop the clip out, then drag it around while you scroll.</p>
  <ul class="clips-list">
    <li><span class="clips-thumb" aria-hidden="true"></span><strong>Market hall opens</strong><span>2:40</span></li>
    <li><span class="clips-thumb" aria-hidden="true"></span><strong>Ferry to the islands</strong><span>4:05</span></li>
    <li><span class="clips-thumb" aria-hidden="true"></span><strong>Lighthouse at low tide</strong><span>3:12</span></li>
    <li><span class="clips-thumb" aria-hidden="true"></span><strong>Harbor at dawn</strong><span>6:48</span></li>
    <li><span class="clips-thumb" aria-hidden="true"></span><strong>Evening catch</strong><span>5:20</span></li>
    <li><span class="clips-thumb" aria-hidden="true"></span><strong>Boatyard in winter</strong><span>3:55</span></li>
  </ul>
</main>
```
```css
.clips { display: grid; gap: var(--space-3); padding: var(--space-3) var(--space-4) var(--space-9); }
.clips h2 { margin: var(--space-2) 0 0; font-size: var(--text-heading); }
.clips p { margin: 0; color: var(--color-text-secondary); }
.clips-frame { display: grid; aspect-ratio: 16 / 9; border-radius: var(--radius-xl); background: var(--color-bg-sunken); }
.clips-frame > * { grid-area: 1 / 1; }
.clips-away { place-self: center; margin: 0; color: var(--color-text-secondary); font-size: var(--text-control); visibility: hidden; }
.clips-frame:has(mini-player:state(floating)) .clips-away { visibility: visible; }
.clips-list { display: grid; margin: var(--space-2) 0 0; padding: 0; list-style: none; }
.clips-list li { display: grid; grid-template-columns: 6rem 1fr auto; align-items: center; gap: var(--space-3); padding-block: var(--space-2); border-block-start: 1px solid var(--color-border-separator); }
.clips-list strong { font-weight: var(--weight-medium); }
.clips-list li > span:last-child { color: var(--color-text-secondary); font-size: var(--text-caption); font-variant-numeric: tabular-nums; }
.clips-thumb { aspect-ratio: 16 / 9; border-radius: var(--radius-md); background: linear-gradient(160deg, oklch(0.45 0.09 230), oklch(0.62 0.12 180) 55%, oklch(0.3 0.06 240)); }
.clips-list li:nth-child(2n) .clips-thumb { background: linear-gradient(170deg, oklch(0.5 0.08 265), oklch(0.74 0.11 40) 60%, oklch(0.3 0.05 245)); }
.clips-list li:nth-child(3n) .clips-thumb { background: linear-gradient(150deg, oklch(0.4 0.06 150), oklch(0.66 0.1 120) 55%, oklch(0.28 0.04 200)); }

.screen { position: relative; aspect-ratio: 16 / 9; overflow: clip; border-radius: var(--radius-xl); color: white; background: oklch(0.3 0.05 245); }
mini-player:is(:state(floating), :state(window)) .screen { border-radius: 0; }
.screen-art { position: absolute; inset: 0; background:
  radial-gradient(40% 50% at 30% 40%, oklch(0.8 0.1 200 / 0.8), transparent 70%),
  linear-gradient(160deg, oklch(0.45 0.09 230), oklch(0.62 0.12 180) 55%, oklch(0.3 0.06 240)); }
.screen-bar { position: absolute; inset: auto 0 0; display: flex; align-items: center; gap: var(--space-2); padding: var(--space-5) var(--space-2) var(--space-2) var(--space-3); background: linear-gradient(transparent, oklch(0 0 0 / 0.55)); }
.screen-title { flex: 1; min-inline-size: 0; overflow: hidden; font-weight: var(--weight-semibold); text-overflow: ellipsis; white-space: nowrap; }
/* 44px targets on touch screens. */
.screen-button { inline-size: var(--target-touch); block-size: var(--target-touch); min-block-size: 0; padding: 0; border: 0; border-radius: var(--radius-full); background: oklch(1 0 0 / 0.18); backdrop-filter: blur(12px); color: inherit; }
.screen-button svg { inline-size: 1.25rem; block-size: 1.25rem; margin: auto; }
mini-player:is(:state(floating), :state(window)) .when-inline,
mini-player:not(:state(floating), :state(window)) .when-out { display: none; }
```
::

### Corners and the keyboard

`corner` sets where the card floats, in writing-direction terms: `end-end` is the bottom right in English and the bottom left in Arabic. It changes as the card is dragged, and `cornerchange` reports each move, so you can remember it. Buttons can send the card somewhere with `--corner` and `data-corner`. With the card focused, the arrow keys move it; Escape brings it back.

::demo{title="Corners" height="420"}
```html
<mini-player id="notes" prefer="floating" corner="start-end" width="260" aria-label="Notes">
  <div class="notes">
    <strong>Standup notes</strong>
    <p>Ship the export fix, then pair on onboarding.</p>
  </div>
</mini-player>
<div class="corners">
  <button type="button" commandfor="notes" command="--toggle" aria-pressed="false">Float the notes</button>
  <div class="corners-pad" role="group" aria-label="Move the notes">
    <button type="button" commandfor="notes" command="--corner" data-corner="start-start">Top left</button>
    <button type="button" commandfor="notes" command="--corner" data-corner="start-end">Top right</button>
    <button type="button" commandfor="notes" command="--corner" data-corner="end-start">Bottom left</button>
    <button type="button" commandfor="notes" command="--corner" data-corner="end-end">Bottom right</button>
  </div>
  <output class="corners-out">corner: start-end</output>
</div>
```
```css
#notes:not(:state(floating), :state(window)) { inline-size: min(100%, 18rem); border-radius: var(--radius-xl); background: var(--color-bg-surface); box-shadow: var(--shadow-border); }
.notes { display: grid; gap: var(--space-1); padding: var(--space-4); }
.notes p { margin: 0; color: var(--color-text-secondary); font-size: var(--text-control); }
.corners { display: grid; justify-items: start; gap: var(--space-4); margin-block-start: var(--space-5); }
.corners-pad { display: grid; grid-template-columns: repeat(2, auto); gap: var(--space-2); }
.corners-out { color: var(--color-text-secondary); font: var(--text-caption) / var(--leading-caption) var(--font-mono); }
```
```js
const notes = document.getElementById('notes')
const out = document.querySelector('.corners-out')
notes.addEventListener('cornerchange', (event) => (out.textContent = `corner: ${event.detail.corner}`))
```
::

### In frameworks

The element is plain HTML and its content stays yours. Frameworks keep rendering into the moved nodes, because a move keeps them the same nodes: state, listeners and bindings go along. Render the player's direct children always and show or hide them with the element's states, as below. A child added to the element while the content is in the window goes to the end of the window; a framework that inserts a child *before* one that already moved to the window fails, so avoid `v-if` and conditional rendering on direct children.

```vue [Vue]
<script setup lang="ts">
import { ref } from 'vue'
const mode = ref('inline')
</script>

<template>
  <mini-player id="lecture" @popchange="mode = $event.detail.mode">
    <video src="/lecture.mp4" playsinline />
    <button class="when-out" commandfor="lecture" command="--pop-in">Back to the page</button>
  </mini-player>
  <button commandfor="lecture" command="--toggle" aria-pressed="false">Open mini player</button>
</template>

<style>
mini-player:not(:state(floating), :state(window)) .when-out { display: none; }
</style>
```

```tsx [React 19]
const player = useRef<HTMLElementTagNameMap['mini-player']>(null)
<mini-player ref={player} id="lecture" onpopchange={(event) => setMode(event.detail.mode)}>
  <video src="/lecture.mp4" playsInline />
</mini-player>
<button onClick={() => player.current?.toggle()}>Open mini player</button>
```

A window can only open from a click or a key press. `popOut()` called from a timer or on load opens the floating card instead; call `popOut({ mode: 'floating' })` when that's what you want anyway, as the [mini player pattern](/patterns/mini-player) does when the video scrolls out of view. It also passes `morph: false`: a morph takes over the page for half a second, which would stop the scroll that triggered it.

## API

::api{tag="mini-player"}
::

`mode` is a read-only property: `'inline'`, `'floating'` or `'window'`. Calls and commands made while a change runs wait for it, and decide from where the content is headed: two quick toggles end in the page.

## Styling

The element is headless: inline, it adds nothing to your content. The skin draws the floating card, the grabber and the placeholder.

| State | When |
| --- | --- |
| `:state(inline)` | The content is in the page. Set once the element is active, so test the other two for "out" styles: `mini-player:not(:state(floating), :state(window))`. |
| `:state(floating)` | The card floats in a corner. The host is `popover="manual"` in the top layer. |
| `:state(window)` | The content is in the picture-in-picture window. The host (showing the placeholder) and the stand-in in the window both match. |
| `:state(dragging)` | The card follows the pointer. |
| `:state(instant)` | A morph between the page and the corner is running: CSS transitions are off. |
| `:state(starting)`, `:state(ending)` | The card's enter and exit without a morph. `starting` holds the start values for one style change; `ending` holds the end values until their transition finishes, then the card goes. |
| `:state(corner-start-start)`, `corner-start-end`, `corner-end-start`, `corner-end-end` | The card's corner. |

| Variable | Value |
| --- | --- |
| `--player-width`, `--player-height` | The `width` and `height` attributes in pixels, when set. The skin sizes the card with them. |

The card moves with a Web Animation on `translate` while it's dragged and while it springs into its corner. CSS transitions outrank animations in the cascade, so don't transition `translate` on the element.

| Skin token | Default | Override on any ancestor |
| --- | --- | --- |
| `--mini-player-width` | `min(20rem, 62vw)` | `--mini-player-width-override` |
| `--mini-player-edge` | `var(--space-4)`, `var(--space-3)` on phones | `--mini-player-edge-override` |
| `--mini-player-radius` | `var(--radius-xl)` | `--mini-player-radius-override` |
| `--mini-player-background` | `var(--material-overlay)` | `--mini-player-background-override` |
| `--mini-player-shadow` | `var(--material-edge), var(--shadow-4), var(--shadow-border)` | `--mini-player-shadow-override` |
| `--mini-player-shadow-held` | `var(--material-edge), var(--shadow-5), var(--shadow-border)` | `--mini-player-shadow-held-override` |

**Motion.** When a person pops the card out or back in with a click or a tap, it morphs between its place in the page and its corner with a view transition of type `mini-player`, over 500 ms on the sheet curve. Changes nobody made directly (`morph: false`, a scroll observer) and browsers without view transitions get a short enter instead: the card scales in from its corner (`--enter-scale`, 250 ms) and leaves faster than it came. After a key press nothing animates, and keyboard moves between corners jump. A drag follows the pointer 1:1, rubber-bands past the edges of the viewport, and lands on a spring that starts at the speed you let go, with a little bounce only after a flick. Under reduced motion nothing morphs or scales: the card crossfades in and out, and a drop lands on the default spring, without bounce.

```css
/* A bigger card with square corners, further from the edges. */
.lecture {
  --mini-player-width-override: 26rem;
  --mini-player-radius-override: 0;
  --mini-player-edge-override: var(--space-6);
}

/* A slower morph. */
:root:active-view-transition-type(mini-player)::view-transition-group(*) {
  animation-duration: 700ms;
}

/* Enter from further away; the exit uses the same values. */
mini-player:state(floating):is(:state(starting), :state(ending)) {
  scale: 0.9;
}
```

## Accessibility

::keyboard-map
---
keys:
  - keys: [Enter, Space]
    action: On a `--pop-out`, `--toggle` or `--pop-in` button, moves the content. A `--toggle` button reports `aria-pressed`.
  - keys: [ArrowUp, ArrowDown, ArrowLeft, ArrowRight]
    action: With the floating card or its grabber focused, moves the card to the corner in that direction, without animating.
  - keys: [Escape]
    action: With focus in the floating card (outside a text field), brings the content back into the page. A menu or dialog open inside the card closes first.
  - keys: [Tab]
    action: Reaches the floating card where it sits in the page's order. A card without a grabber is focusable itself.
---
::

- **Named region.** The floating card is a region named by the element's `aria-label`, or by `label` ("Mini player" by default). Inline, the element adds no role.
- **Focus stays put, then comes back.** Popping out doesn't move focus in the page; a window takes focus as it opens, and focus inside the content goes along with it. When the control that had focus hides as the content moves (a "pop out" button that shows only in the page), focus goes to the grabber, else the card, else the first visible control. When the content comes back while focus was inside it, focus returns to the button that popped it out.
- **Toggle buttons.** A `--toggle` button reports `aria-pressed`. Give it a fixed name ("Open mini player") and write `aria-pressed="false"` in the markup, so it's a toggle before the element activates.
- **No drag-only paths.** The arrow keys, a grabber's click (next corner, clockwise) and `--corner` buttons move the card without dragging (WCAG 2.5.7). Presses on buttons and fields inside the card never start a drag.
- **Targets.** The grabber spans the middle half of the card's top edge and is 24 pixels tall; on touch screens its hit area reaches 44 pixels down, so keep controls out of the top center of the card. The top corners stay free.
- **Timers.** A ticking clock should be `role="timer"`, which screen readers don't read on every tick, not an `<output>` or a live region.
- **Forced colors.** The card gets a real border, dashed while dragged, and the grabber paints in the text color.
- **Moving content.** A chat or a feed that updates on its own inside the player should start updating only when the person asks for it, or offer a pause (WCAG 2.2.2).

## Platform

::tiers{tag="mini-player"}
::

- **Document Picture-in-Picture** (🔮, Chrome and Edge on desktop, Firefox 151) needs a top-level page and a click or key press. In a frame, from a timer, in Safari and on phones, the floating card opens instead, so the same markup works everywhere.
- **Popover and invoker commands** are Baseline; `webui.dev/polyfills` adds invoker commands where they're missing. `popOut()` works either way.
- **View transitions** give the morph where they exist; elsewhere the card scales in and out with CSS transitions, driven by the `starting` and `ending` states.
- **`navigator.userActivation`** tells a change a person made from one they didn't, which decides whether it morphs. Without it, every change a person could have made morphs; pass `morph` to decide yourself.
- In the window, the content keeps playing: the element restores playback, the playhead and scroll offsets that a move between documents would drop. Custom elements with shadow roots inside the content may lose their shadow styles in the window, so keep that content plain HTML.

## Patterns

::card-grid
:pattern-card{name="mini-player"}
::
