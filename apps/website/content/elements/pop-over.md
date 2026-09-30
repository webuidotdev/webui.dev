---
title: Pop over
description: An anchored popover that grows out of its invoker, opens on click or hover, flips at the viewport edge, becomes a sheet on phones and can morph out of its button.
tag: pop-over
category: Overlays
wave: W1
status: experimental
apg: https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/
---

`<pop-over>` is a native popover that knows where it came from. You write `popover` on it and point a button at it with `commandfor`; the browser opens and closes it, dismisses it on Escape and outside presses, stacks nested popovers and returns focus. The element anchors it to the button that opened it, flips it when the preferred side has no room, reports where it landed so your styles can grow it out of the button, keeps it in place while it animates out, and on narrow screens presents the same panel as a sheet you drag down to close.

::demo{title="Notifications" height="440" align="start"}
```html
<header class="app-bar">
  <strong class="app-name">Northwind</strong>
  <button type="button" class="bell" data-variant="ghost" data-icon-only
          aria-label="Notifications, 2 unread" commandfor="inbox" command="toggle-popover">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>
    <span class="bell-dot" aria-hidden="true"></span>
  </button>
</header>

<pop-over id="inbox" popover placement="block-end span-inline-start" offset="12px">
  <div class="inbox" role="dialog" aria-labelledby="inbox-title">
    <header>
      <h2 id="inbox-title">Notifications</h2>
      <button type="button" data-variant="ghost" data-size="sm">Mark all as read</button>
    </header>
    <ul>
      <li data-unread>
        <span class="avatar" aria-hidden="true">GH</span>
        <p><strong>Grace Hopper</strong> commented on <a href="#release">Release notes</a><time>2 minutes ago</time></p>
      </li>
      <li data-unread>
        <span class="avatar" aria-hidden="true">AL</span>
        <p><strong>Ada Lovelace</strong> invited you to <a href="#planning">Q3 planning</a><time>1 hour ago</time></p>
      </li>
      <li>
        <span class="avatar" aria-hidden="true">KJ</span>
        <p><strong>Katherine Johnson</strong> approved <a href="#budget">Budget review</a><time>Yesterday</time></p>
      </li>
    </ul>
  </div>
  <span data-part="arrow"></span>
</pop-over>
```
```css
.app-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  inline-size: min(100%, 34rem);
  margin-inline: auto;
  padding: var(--space-2) var(--space-2) var(--space-2) var(--space-4);
  border-radius: var(--radius-xl);
  background: var(--color-bg-surface);
  box-shadow: var(--shadow-border);
}

.bell { position: relative; }

.bell-dot {
  position: absolute;
  inset-block-start: 0.5rem;
  inset-inline-end: 0.5rem;
  inline-size: 0.5rem;
  block-size: 0.5rem;
  border-radius: var(--radius-full);
  background: var(--color-accent-solid);
  box-shadow: 0 0 0 2px var(--color-bg-surface);
}

#inbox { --pop-over-padding-override: 0px; }

.inbox { inline-size: min(22rem, 100vw - 2rem); }

.inbox header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-3) var(--space-2) var(--space-2) var(--space-4);
}

.inbox h2 { margin: 0; font-size: var(--text-body); }

.inbox ul { margin: 0; padding: 0 var(--space-2) var(--space-2); list-style: none; }

.inbox li {
  position: relative;
  display: flex;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-5) var(--space-3) var(--space-2);
  border-radius: calc(var(--pop-over-radius) - var(--space-2));
}

.inbox li[data-unread]::after {
  content: "";
  position: absolute;
  inset-block-start: 1.25rem;
  inset-inline-end: var(--space-2);
  inline-size: 0.5rem;
  block-size: 0.5rem;
  border-radius: var(--radius-full);
  background: var(--color-accent-solid);
}

.inbox p { margin: 0; font-size: var(--text-control); line-height: var(--leading-snug); text-wrap: pretty; }

.inbox time { display: block; margin-block-start: var(--space-1); color: var(--color-text-secondary); font-size: var(--text-caption); }
```
::

## Anatomy

::anatomy{tag="pop-over"}
```html
<!-- The invoker is the anchor -->
<button commandfor="actions" command="toggle-popover">Actions</button>

<!-- The host positions; it draws nothing -->
<pop-over id="actions" popover placement="block-end span-inline-end">
  <div class="panel">…</div>       <!-- first element child: your panel -->
  <span data-part="arrow"></span>  <!-- optional: points at the anchor -->
</pop-over>

<!-- Hover, focus or long-press opens a hint -->
<a href="/people/ada" interestfor="card">Ada</a>
<pop-over id="card" popover="hint">…</pop-over>
```
::

- **The host is the popover and the positioner.** It sits in the top layer, anchored to its invoker, and draws nothing: the element resets the browser's popover chrome, and the skin moves the design system's popover surface onto your panel.
- **`popover` is yours.** `popover` (auto) light-dismisses and closes other popovers, `popover="manual"` stays until something closes it, `popover="hint"` suits hover cards. Without the attribute the element adds `popover="auto"` and warns in development.
- **Any invoker works:** `commandfor` with `toggle-popover`, `show-popover` or `hide-popover`, `popovertarget`, `interestfor`, or `showPopover({ source })` from script. The popover grows out of the element that opened it.

## Examples

### Placement

`placement` takes the logical keywords of CSS `position-area`, so `inline-end` is the right in a left-to-right page and the left in a right-to-left one. `span-*` keywords align an edge with the anchor instead of centering. When the preferred side has no room the popover flips to the other one; `flip="false"` keeps it where you put it.

::demo{title="Placements" height="360"}
```html
<div class="compass">
  <button type="button" class="north" commandfor="north" command="toggle-popover">block-start</button>
  <button type="button" class="west" commandfor="west" command="toggle-popover">inline-start</button>
  <button type="button" class="east" commandfor="east" command="toggle-popover">inline-end</button>
  <button type="button" class="south" commandfor="south" command="toggle-popover">block-end</button>

  <pop-over id="north" popover placement="block-start"><p class="tip">Above, centered</p><span data-part="arrow"></span></pop-over>
  <pop-over id="west" popover placement="inline-start"><p class="tip">Before, centered</p><span data-part="arrow"></span></pop-over>
  <pop-over id="east" popover placement="inline-end span-block-end"><p class="tip">After, top-aligned</p><span data-part="arrow"></span></pop-over>
  <pop-over id="south" popover placement="block-end" offset="12px"><p class="tip">Below, 12px away</p><span data-part="arrow"></span></pop-over>
</div>
```
```css
.compass {
  display: grid;
  grid-template-areas: ". north ." "west . east" ". south .";
  gap: var(--space-4) var(--space-2);
  place-items: center;
}

.north { grid-area: north; }
.west { grid-area: west; }
.east { grid-area: east; }
.south { grid-area: south; }

.compass button { font-family: var(--font-mono); font-size: var(--text-caption); }

.tip { margin: 0; font-size: var(--text-control); white-space: nowrap; }
```
::

### Hover card

Point `interestfor` at a `popover="hint"` and it opens after a short hover, on keyboard focus, and on a long press on touch screens. The pointer can move into the card, which may hold links and buttons: the browser links it to the trigger with `aria-details`. Chromium supports interest invokers natively; load `webui.dev/polyfills` for Firefox and Safari.

::demo{title="Profile card" height="520"}
```html
<article class="review">
<p class="byline">
  Reviewed by <a href="#grace" interestfor="grace">Grace Hopper</a>
  and approved yesterday.
</p>

<pop-over id="grace" popover="hint" placement="block-start span-inline-end">
  <div class="profile">
    <header>
      <span class="avatar" data-size="lg" aria-hidden="true">GH</span>
      <div>
        <strong>Grace Hopper</strong>
        <p>Compiler lead · Arlington</p>
      </div>
    </header>
    <p>Wrote the first compiler, and the manual that taught people to use it.</p>
    <footer>
      <a href="#grace" data-variant="solid" data-size="sm">View profile</a>
      <span class="badge" data-tone="success">Available</span>
    </footer>
  </div>
</pop-over>
</article>
```
```css
.byline { max-inline-size: 28rem; text-wrap: pretty; }

/* A long press opens the card: keep the phone's link menu out of the way. */
.byline [interestfor] { -webkit-touch-callout: none; }

.profile { display: grid; gap: var(--space-3); inline-size: 18rem; }
.profile header { display: flex; align-items: center; gap: var(--space-3); }
.profile header p,
.profile > p { margin: 0; color: var(--color-text-secondary); font-size: var(--text-control); text-wrap: pretty; }
.profile footer { display: flex; align-items: center; justify-content: space-between; }
```
::

### A form in a popover

`autofocus` inside the panel puts focus in the field when the popover opens, and closing it returns focus to the button. The panel is a non-modal dialog, so give it `role="dialog"` and a name.

::demo{title="Rename" height="300" align="start"}
```html
<div class="file">
  <span class="file-name">Quarterly report.pdf</span>
  <button type="button" data-size="sm" commandfor="rename" command="toggle-popover">Rename</button>
</div>

<pop-over id="rename" popover placement="block-end span-inline-start">
  <form class="rename" role="dialog" aria-labelledby="rename-title">
    <h2 id="rename-title">Rename file</h2>
    <label>Name <input name="name" value="Quarterly report" autofocus required></label>
    <div class="rename-actions">
      <button type="button" commandfor="rename" command="hide-popover">Cancel</button>
      <button type="submit" data-variant="solid">Save</button>
    </div>
  </form>
</pop-over>
```
```css
.file {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  inline-size: min(100%, 26rem);
  margin-inline: auto;
  padding: var(--space-2) var(--space-2) var(--space-2) var(--space-4);
  border-radius: var(--radius-xl);
  background: var(--color-bg-surface);
  box-shadow: var(--shadow-border);
}

.rename { display: grid; gap: var(--space-3); inline-size: 17rem; }
.rename h2 { margin: 0; font-size: var(--text-body); }
.rename label { display: grid; gap: var(--space-1); font-weight: var(--weight-medium); }
.rename-actions { display: flex; justify-content: flex-end; gap: var(--space-2); }
```
```js
const popover = document.getElementById('rename')
const form = popover.querySelector('form')
form.addEventListener('submit', (event) => {
  event.preventDefault()
  document.querySelector('.file-name').textContent = `${form.elements.name.value}.pdf`
  popover.hidePopover()
})
```
::

### A sheet on phones

With `adaptive="(width < 40rem)"` the same panel becomes a sheet on narrow screens: it rises from the bottom edge over a dimmed page with a grabber at the top, follows the finger, and closes when you drag it down or tap the dimmed area. Switch the preview between phone and desktop to see both.

::demo{title="Share" device="phone"}
```html
<article class="photo">
  <div class="photo-image" role="img" aria-label="Sunrise over the harbor"></div>
  <footer>
    <div><strong>Harbor at dawn</strong><p>Shot on May 12</p></div>
    <button type="button" data-variant="solid" commandfor="share" command="toggle-popover">Share</button>
  </footer>

  <pop-over id="share" popover adaptive="(width < 40rem)" placement="block-end span-inline-start">
    <div class="share" role="dialog" aria-labelledby="share-title">
      <h2 id="share-title">Share photo</h2>
      <ul class="share-targets">
        <li><button type="button" data-variant="ghost"><span class="share-icon"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg></span>Mail</button></li>
        <li><button type="button" data-variant="ghost"><span class="share-icon"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20l1.2-4.8A8.5 8.5 0 1 1 21 11.5z"/></svg></span>Messages</button></li>
        <li><button type="button" data-variant="ghost"><span class="share-icon"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></svg></span>Notes</button></li>
        <li><button type="button" data-variant="ghost"><span class="share-icon"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 20h14"/></svg></span>Save</button></li>
      </ul>
      <button type="button" class="share-copy">Copy link</button>
      <button type="button" commandfor="share" command="hide-popover">Cancel</button>
    </div>
  </pop-over>
</article>
```
```css
.photo {
  inline-size: min(100%, 22rem);
  margin-inline: auto;
  overflow: hidden;
  border-radius: var(--radius-2xl);
  background: var(--color-bg-surface);
  box-shadow: var(--shadow-border), var(--shadow-1);
}

.photo-image {
  aspect-ratio: 4 / 3;
  background: linear-gradient(160deg, var(--color-warning-solid), var(--color-danger-solid) 45%, var(--color-accent-solid));
}

.photo footer { display: flex; align-items: center; justify-content: space-between; padding: var(--space-3) var(--space-4); }
.photo footer p { margin: 0; color: var(--color-text-secondary); font-size: var(--text-caption); }

.share { display: grid; gap: var(--space-3); min-inline-size: 18rem; }
.share h2 { margin: 0; font-size: var(--text-body); text-align: center; }

.share-targets {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  align-items: start;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.share-targets button {
  display: grid;
  justify-items: center;
  gap: var(--space-2);
  inline-size: 100%;
  padding: var(--space-2) 0;
  font-size: var(--text-caption);
}

.share-icon {
  display: grid;
  place-items: center;
  inline-size: 3rem;
  block-size: 3rem;
  border-radius: var(--radius-xl);
  background: var(--color-bg-sunken);
}

.share-icon svg { inline-size: 1.5rem; block-size: 1.5rem; }
```
::

### Morph

With `morph`, the popover grows out of its button and shrinks back into it with a view transition, on the default spring. The button stays where it is: it is the anchor, and the way to close. A press or a key while the morph runs finishes it at once, so a quick click into the panel lands. Opened from the keyboard the change is instant; under reduced motion the popover fades like any other. It needs a `commandfor` invoker.

::demo{title="Feedback" height="440"}
```html
<div class="feedback-corner">
  <button type="button" class="feedback-button" commandfor="feedback" command="toggle-popover">Feedback</button>

  <pop-over id="feedback" popover morph placement="block-end">
    <form class="feedback" role="dialog" aria-label="Send feedback">
      <label>
        <span class="visually-hidden">Feedback</span>
        <textarea name="message" rows="4" placeholder="What would make this better?" autofocus></textarea>
      </label>
      <div class="feedback-actions">
        <button type="button" data-size="sm" commandfor="feedback" command="hide-popover">Cancel</button>
        <button type="submit" data-size="sm" data-variant="solid">Send</button>
      </div>
    </form>
  </pop-over>
</div>
```
```css
.feedback-button { border-radius: var(--radius-full); }

#feedback { --pop-over-padding-override: var(--space-2); }

.feedback { display: grid; gap: var(--space-2); inline-size: 20rem; }
.feedback textarea { inline-size: 100%; resize: none; }
.feedback-actions { display: flex; justify-content: flex-end; gap: var(--space-2); }
```
```js
const popover = document.getElementById('feedback')
popover.querySelector('form').addEventListener('submit', (event) => {
  event.preventDefault()
  event.target.reset()
  popover.hidePopover()
})
```
::

### Nested popovers

A popover opened from inside another stays open alongside it, the way native `popover` stacks: Escape and outside presses close one level at a time. Put the inner popover inside the outer one's panel.

::demo{title="Move to folder" height="340" align="start"}
```html
<div class="row">
  <span>Invoice 1042.pdf</span>
  <button type="button" data-size="sm" commandfor="file-menu" command="toggle-popover">More</button>
</div>

<pop-over id="file-menu" popover placement="block-end span-inline-start" offset="12px">
  <div class="list" role="group" aria-label="File">
    <button type="button" data-variant="ghost">Download</button>
    <button type="button" data-variant="ghost" commandfor="folders" command="toggle-popover">Move to…</button>
    <button type="button" data-variant="ghost">Delete</button>
    <pop-over id="folders" popover placement="inline-start span-block-end" offset="12px">
      <div class="list" role="group" aria-label="Folders">
        <button type="button" data-variant="ghost">Invoices</button>
        <button type="button" data-variant="ghost">Receipts</button>
        <button type="button" data-variant="ghost">Archive</button>
      </div>
    </pop-over>
  </div>
</pop-over>
```
```css
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  inline-size: min(100%, 26rem);
  margin-inline: auto;
  padding: var(--space-2) var(--space-2) var(--space-2) var(--space-4);
  border-radius: var(--radius-xl);
  background: var(--color-bg-surface);
  box-shadow: var(--shadow-border);
}

#file-menu,
#folders { --pop-over-padding-override: var(--space-1); }

.list { display: grid; min-inline-size: 10rem; }

.list button {
  justify-content: flex-start;
  border-radius: calc(var(--pop-over-radius) - var(--space-1));
}
```
::

For real menus, with arrow keys, typeahead and `role="menu"`, use `<dropdown-menu>`: `<pop-over>` is for panels whose content you tab through.

### In frameworks

The element is plain HTML, so frameworks set its properties and listen to the native events:

```vue [Vue]
<button commandfor="filters" command="toggle-popover">Filters</button>
<pop-over id="filters" popover :open="open" @toggle="open = $event.newState === 'open'">
  <FilterPanel />
</pop-over>
```

```tsx [React 19]
<pop-over id="filters" popover="" open={open} ontoggle={(event) => setOpen(event.newState === 'open')}>
  <FilterPanel />
</pop-over>
```

## API

::api{tag="pop-over"}
::

The popover API is the element's own: `showPopover({ source })`, `hidePopover()` and `togglePopover()`, the `beforetoggle` and `toggle` events, and the `toggle-popover`, `show-popover` and `hide-popover` commands. Setting `open` calls them for you.

## Styling

The element sets states and variables; the skin (or your CSS) draws everything. Your panel is the first element child, so style it directly.

| State | When |
| --- | --- |
| `:state(open)` | The popover is showing. |
| `:state(starting)` | The first frame after it opens: the style it enters from. |
| `:state(ending)` | It is closing and its exit animations are running. The element keeps it rendered, and in place, until they finish. |
| `:state(instant)` | Opened or closed from the keyboard, by a morph, or already open at load: skip the transitions. |
| `:state(sheet)` | The sheet presentation: `adaptive` matches, or the browser has no anchor positioning on a narrow screen. |
| `:state(dragging)` | The sheet follows a mouse drag. |
| `:state(side-top)`, `side-right`, `side-bottom`, `side-left` | The side of the anchor it ended up on, after flipping. |
| `:state(align-start)`, `align-center`, `align-end` | How it lines up with the anchor along that side. |

| Variable | Value |
| --- | --- |
| `--transform-origin` | The point of the popover closest to the anchor's center: grow and shrink from it. |
| `--anchor-width`, `--anchor-height` | The anchor's size, measured on open and on resize. |
| `--available-height` | The room between the popover's anchored edge and the viewport edge. |

| Part | What it is |
| --- | --- |
| `::part(sheet-backdrop)` | The dimmed layer behind a sheet. |
| `::part(sheet-track)` | The empty space above a sheet: its closed position. |

| Skin token | Default | Override on any ancestor |
| --- | --- | --- |
| `--pop-over-padding` | `var(--space-4)` | `--pop-over-padding-override` |
| `--pop-over-radius` | `var(--popover-radius)` | `--pop-over-radius-override` |
| `--pop-over-max-inline-size` | `var(--container-md)` | `--pop-over-max-inline-size-override` |
| `--pop-over-background` | `var(--material-raised)` | `--pop-over-background-override` |
| `--pop-over-backdrop-filter` | `blur(var(--material-blur)) saturate(var(--material-saturate))` | `--pop-over-backdrop-filter-override` |
| `--pop-over-shadow` | `var(--material-edge), var(--shadow-2), var(--shadow-border)` | `--pop-over-shadow-override` |
| `--pop-over-arrow-size` | `10px` | `--pop-over-arrow-size-override` |
| `--pop-over-sheet-radius` | `var(--radius-3xl)` | `--pop-over-sheet-radius-override` |
| `--pop-over-sheet-shadow` | `var(--material-edge), var(--shadow-3), var(--shadow-border)` | `--pop-over-sheet-shadow-override` |
| `--pop-over-sheet-max-inline-size` | `40rem` | `--pop-over-sheet-max-inline-size-override` |
| `--pop-over-sheet-grabber` | `var(--color-border-default)` | `--pop-over-sheet-grabber-override` (`transparent` hides it) |

The skin enters from `scale(0.95)` and transparent over 200 ms on `--ease-out`, growing out of `--transform-origin`, and leaves in 150 ms. A sheet slides up in 500 ms on `--ease-drawer`. Your own motion follows the same pattern:

```css
/* Drop in from the anchor instead of scaling. */
@media (prefers-reduced-motion: no-preference) {
  pop-over > .panel {
    transition-property: opacity, translate;
  }

  pop-over:state(side-bottom):is(:state(starting), :state(ending)):not(:state(instant)) > .panel {
    scale: none;
    translate: 0 -6px;
  }
}

/* A tinted surface for one popover: set the token's override on the element. */
#tips {
  --pop-over-background-override: var(--color-accent-subtle-bg);
}
```

The gap to the anchor is a margin the element writes on itself. A reset that zeroes every element's margin, such as `* { margin: 0 }`, removes it, so leave popovers out of it: `:not([popover])`.

## Accessibility

::keyboard-map
---
keys:
  - keys: [Enter, Space]
    action: On the invoker, opens or closes the popover. Opening from the keyboard doesn't animate.
  - keys: [Escape]
    action: Closes the topmost popover and returns focus to the element that had it before, usually the invoker.
  - keys: [Tab, Shift+Tab]
    action: Moves through the panel's content. Focus can leave an anchored popover, which stays open until dismissed. Focus leaving a sheet closes it.
---
::

- **Expanded state.** Invokers that open the popover (`commandfor` with `toggle-popover` or `show-popover`, and `popovertarget`) get `aria-expanded`, kept in sync even where invoker commands are polyfilled.
- **Name the panel.** A panel with controls is a non-modal dialog: give it `role="dialog"` and a name with `aria-labelledby`. Plain text needs no role.
- **Focus.** Put `autofocus` on the control that should take focus when it opens. Closing returns focus to where it was, if focus was inside the popover.
- **Removed while open.** A popover taken out of the page (a framework's conditional render) takes its `aria-expanded` off the invokers. It keeps `open`, so inserting it again shows it again.
- **Hover cards** follow WCAG 1.4.13: the pointer can move into them, Escape dismisses them, and they stay until interest ends. Touch screens open them with a long press. Browsers link the card to its trigger with `aria-details`; where interest invokers are polyfilled the element adds it. Never put information only in a hover card.
- **Sheets.** Dragging has single-pointer alternatives: tapping the dimmed area closes a sheet (`popover` auto), and Escape always does. Add a visible close button too. A sheet covers the page, so focus leaving it closes it rather than reaching controls under the dimmed layer, and keys that scroll up (Arrow Up, Page Up, Home) never close it.
- **Motion.** Under reduced motion popovers only fade, sheets fade instead of sliding, and morph popovers fade in place. Keyboard-initiated opens and closes never animate.
- **Forced colors.** The panel keeps a visible border and the arrow its edges.

See the [ARIA Authoring Practices disclosure pattern](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/); for menus of actions use `<dropdown-menu>`, which follows the menu pattern.

## Platform

::tiers{tag="pop-over"}
::

- **Without anchor positioning** the popover is centered in the viewport, and it becomes a sheet on screens narrower than 40rem.
- **Without `overlay`** (Firefox, Safari) the element keeps a closing popover rendered through `:state(ending)`, above the page, until its exit animation ends.
- **Without interest invokers** (Firefox, Safari) hover cards need `webui.dev/polyfills`; long press on touch works everywhere.
- **Without `popover="hint"`** (Safari) a hint behaves as a manual popover, which the element still closes on Escape and outside presses when interest opened it.
- **View transitions** run document-wide: element-scoped transitions don't capture the top layer yet. Without them, `morph` falls back to the regular enter and exit.
- **Right-to-left sections.** `position-area` reads its logical keywords in the page's direction, so the element mirrors them for a popover inside a section whose `dir` differs from the page's. Firefox still misplaces popovers under a right-to-left section of a left-to-right page; a right-to-left page works everywhere.

## Patterns

::card-grid
:pattern-card{name="morph-popover"}
:pattern-card{name="action-sheet"}
:pattern-card{name="hover-card"}
::
