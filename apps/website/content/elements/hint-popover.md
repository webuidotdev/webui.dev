---
title: Hint popover
description: An accessible tooltip that opens on hover, keyboard focus and long press, stays while the pointer moves into it, opens instantly after the first one and shows the trigger's keyboard shortcut.
tag: hint-popover
category: Overlays
wave: W1
status: experimental
apg: https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/
---

`<hint-popover>` is a tooltip you point at with `interestfor`. The element is the bubble itself: a native `popover="hint"` in the top layer, anchored to the button or link that opened it. It opens after the pointer rests on the trigger, at once when the trigger gets keyboard focus, and on a long press on touch screens. Once one hint has been open, the next ones open without waiting or animating, so sliding along a toolbar feels immediate. The pointer can move into the hint, Escape dismisses it, the trigger is described by it, and a trigger with `aria-keyshortcuts` gets its shortcut shown in the hint, formatted for the platform.

::demo{title="Editor toolbar" height="260"}
```html
<div class="editor">
  <div class="editor-toolbar" role="group" aria-label="Formatting">
    <button type="button" data-variant="ghost" data-icon-only aria-label="Bold"
            aria-keyshortcuts="Meta+B" interestfor="hint-bold">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z"/></svg>
    </button>
    <button type="button" data-variant="ghost" data-icon-only aria-label="Italic"
            aria-keyshortcuts="Meta+I" interestfor="hint-italic">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 4h-9M14 20H5M15 4 9 20"/></svg>
    </button>
    <button type="button" data-variant="ghost" data-icon-only aria-label="Underline"
            aria-keyshortcuts="Meta+U" interestfor="hint-underline">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4v6a6 6 0 0 0 12 0V4M4 20h16"/></svg>
    </button>
    <span class="editor-divider" aria-hidden="true"></span>
    <button type="button" data-variant="ghost" data-icon-only aria-label="Insert link"
            aria-keyshortcuts="Meta+K" interestfor="hint-link">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"/></svg>
    </button>
    <button type="button" data-variant="ghost" data-icon-only aria-label="Add comment"
            aria-keyshortcuts="Meta+Alt+M" interestfor="hint-comment">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
    </button>
  </div>
  <p class="editor-text">Rest on a button, then slide along the row. Or press Tab.</p>
</div>

<hint-popover id="hint-bold">Bold</hint-popover>
<hint-popover id="hint-italic">Italic</hint-popover>
<hint-popover id="hint-underline">Underline</hint-popover>
<hint-popover id="hint-link">Insert link</hint-popover>
<hint-popover id="hint-comment">Add comment</hint-popover>
```
```css
.editor {
  inline-size: min(100%, 30rem);
  border-radius: var(--radius-xl);
  background: var(--color-bg-surface);
  box-shadow: var(--shadow-border);
}

.editor-toolbar {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  padding: var(--space-2);
  border-block-end: 1px solid var(--color-border-separator);
}

.editor-toolbar svg {
  inline-size: 1.125rem;
  block-size: 1.125rem;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.75;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.editor-divider {
  inline-size: 1px;
  block-size: var(--space-5);
  margin-inline: var(--space-1);
  background: var(--color-border-separator);
}

.editor-text {
  margin: 0;
  padding: var(--space-4) var(--space-5) var(--space-5);
  color: var(--color-text-secondary);
}
```
::

## Anatomy

::anatomy{tag="hint-popover"}
```html
<button interestfor="save-hint"                  <!-- the trigger: a button or a link -->
        aria-keyshortcuts="Meta+S">Save</button>  <!-- optional: shown in the hint -->

<hint-popover id="save-hint">                    <!-- the bubble; popover="hint" is added -->
  Save changes                                    <!-- text only -->
  <span data-part="arrow"></span>                 <!-- optional: points at the trigger -->
  <span data-part="shortcut" aria-hidden="true"> <kbd dir="ltr">⌘S</kbd></span> <!-- added by the element -->
</hint-popover>
```
::

- **The host is the bubble.** It sits in the top layer, anchored to the trigger the pointer or focus is on, and flips when the preferred side has no room. Style it directly: `hint-popover { … }`.
- **Text only.** A hint can't hold links, buttons or fields: nobody could reach them by keyboard. For interactive content, use a [hover card](/patterns/hover-card) built on `<pop-over>`.
- **Any number of triggers** can point at one hint. It opens next to whichever one has the pointer or focus.
- **`popover` is optional.** The element adds `popover="hint"`. Where the browser doesn't know that value yet, it behaves as `manual`, and the element closes the other hints itself.

## Examples

### Shortcut hints

When the trigger has `aria-keyshortcuts`, the element adds its first shortcut at the end of the hint, formatted for the platform: `Meta+S` reads ⌘S on Apple devices and Ctrl+S elsewhere. The shortcut node is the only thing the element adds to your content. Write your own `[data-part=shortcut]` and it's left alone.

::demo{title="Shortcuts" height="200"}
```html
<div class="actions">
  <button type="button" interestfor="hint-save" aria-keyshortcuts="Meta+S">Save</button>
  <button type="button" interestfor="hint-find" aria-keyshortcuts="Meta+F">Find</button>
  <button type="button" interestfor="hint-palette" aria-keyshortcuts="Meta+Shift+P">Commands</button>
</div>

<hint-popover id="hint-save">Save changes</hint-popover>
<hint-popover id="hint-find">Find in document</hint-popover>
<hint-popover id="hint-palette">Open the command palette</hint-popover>
```
```css
.actions { display: flex; flex-wrap: wrap; gap: var(--space-3); }
```
::

### Placement and the arrow

`placement` takes the logical keywords of CSS `position-area`: `block-start` (the default, above), `block-end`, `inline-start` and `inline-end`, which follow the reading direction: switch the demo to right to left and `inline-start` moves to the right. `offset` sets the gap. An empty `[data-part=arrow]` becomes a pointer that stays on the middle of the trigger, on whichever side the hint lands. Near the edge of the screen, a hint keeps 8px clear of it.

::demo{title="Placements" height="300"}
```html
<div class="compass">
  <button type="button" class="n" interestfor="hint-n">Above</button>
  <button type="button" class="w" interestfor="hint-w">Before</button>
  <button type="button" class="e" interestfor="hint-e">After</button>
  <button type="button" class="s" interestfor="hint-s">Below</button>
</div>

<hint-popover id="hint-n">block-start<span data-part="arrow"></span></hint-popover>
<hint-popover id="hint-w" placement="inline-start">inline-start<span data-part="arrow"></span></hint-popover>
<hint-popover id="hint-e" placement="inline-end">inline-end<span data-part="arrow"></span></hint-popover>
<hint-popover id="hint-s" placement="block-end" offset="10">block-end, 10px away<span data-part="arrow"></span></hint-popover>
```
```css
.compass {
  display: grid;
  grid-template: repeat(3, auto) / repeat(3, auto);
  gap: var(--space-2);
  place-items: center;
}
.n { grid-area: 1 / 2; }
.w { grid-area: 2 / 1; }
.e { grid-area: 2 / 3; }
.s { grid-area: 3 / 2; }
```
::

### Longer text and timing

Hints wrap at 20rem, without leaving a single word on the last line. `delay` is how long the pointer rests before the hint opens (500 ms by default), and `close-delay` how long it stays once the pointer has left the trigger and the hint (150 ms). Keyboard focus ignores both.

::demo{title="Plan limits" height="260"}
```html
<dl class="usage">
  <div>
    <dt>
      Seats
      <button type="button" class="info" data-variant="ghost" data-size="sm" data-icon-only
              aria-label="About seats" interestfor="hint-seats">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/></svg>
      </button>
    </dt>
    <dd>18 of 25</dd>
  </div>
  <div>
    <dt>
      Storage
      <button type="button" class="info" data-variant="ghost" data-size="sm" data-icon-only
              aria-label="About storage" interestfor="hint-storage">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/></svg>
      </button>
    </dt>
    <dd>41.2 GB of 100 GB</dd>
  </div>
</dl>

<hint-popover id="hint-seats" delay="300">
  Everyone invited to the workspace takes a seat, including guests with edit access. Viewers are free.
</hint-popover>
<hint-popover id="hint-storage" delay="300" close-delay="300">
  Files in the trash count until they are deleted for good, 30 days after you remove them.
</hint-popover>
```
```css
.usage {
  display: grid;
  gap: var(--space-2);
  inline-size: min(100%, 22rem);
  margin: 0;
}
.usage > div {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-2) var(--space-2) var(--space-2) var(--space-4);
  border-radius: var(--radius-lg);
  background: var(--color-bg-surface);
  box-shadow: var(--shadow-border);
}
.usage dt { display: flex; align-items: center; gap: var(--space-1); font-weight: var(--weight-medium); }
.usage dd { margin: 0 var(--space-2) 0 0; color: var(--color-text-secondary); font-variant-numeric: tabular-nums; }
.info { color: var(--color-text-secondary); }
.info svg { inline-size: 1rem; block-size: 1rem; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
```
::

### Unavailable actions

A `disabled` button can't be focused or hovered, so it gets no hint, as in the browser. When a hint should explain why an action is unavailable, use `aria-disabled="true"` and ignore the click in your script.

::demo{title="Publish" height="200"}
```html
<div class="publish">
  <button type="button" data-variant="solid" aria-disabled="true" interestfor="hint-publish">Publish</button>
  <button type="button">Save draft</button>
</div>

<hint-popover id="hint-publish">Add a title before you publish</hint-popover>
```
```css
.publish { display: flex; gap: var(--space-3); }
.publish [aria-disabled="true"] { opacity: var(--opacity-disabled); cursor: not-allowed; }
```
```js
document.querySelector('[aria-disabled="true"]').addEventListener('click', (event) => {
  event.preventDefault()
})
```
::

### Touch

There's no hover on a touch screen: a long press on the trigger shows the hint, and a tap never does, so the button still works as a button. The hint stays after you lift your finger and closes on the next tap anywhere. Keep hints above their triggers, the default, so the finger doesn't cover them. Touch hints use larger text, because they're read at arm's length.

::demo{title="Photo actions" device="phone" align="start"}
```html
<figure class="photo">
  <div class="photo-image" role="img" aria-label="Photo"></div>
  <figcaption>Press and hold a button to see what it does.</figcaption>
</figure>

<nav class="photo-actions" aria-label="Photo">
  <button type="button" data-variant="ghost" data-icon-only aria-label="Share" interestfor="hint-share">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13"/></svg>
  </button>
  <button type="button" data-variant="ghost" data-icon-only aria-label="Favorite" interestfor="hint-favorite">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7z"/></svg>
  </button>
  <button type="button" data-variant="ghost" data-icon-only aria-label="Edit" interestfor="hint-edit">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>
  </button>
  <button type="button" data-variant="ghost" data-icon-only aria-label="Move to trash" interestfor="hint-trash">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>
  </button>
</nav>

<hint-popover id="hint-share">Share a copy</hint-popover>
<hint-popover id="hint-favorite">Add to favorites</hint-popover>
<hint-popover id="hint-edit">Crop, adjust or add a filter</hint-popover>
<hint-popover id="hint-trash">Kept for 30 days in Recently deleted</hint-popover>
```
```css
.photo {
  display: flex;
  flex-direction: column;
  /* The photo fills the screen above the action bar. */
  block-size: calc(100dvh - 7rem - env(safe-area-inset-bottom));
  margin: 0;
}
.photo-image {
  flex: 1;
  min-block-size: 0;
  border-radius: var(--radius-xl);
  background: linear-gradient(180deg, var(--color-accent-subtle-bg) 0%, var(--color-accent-solid) 100%);
}
.photo figcaption {
  margin-block-start: var(--space-3);
  color: var(--color-text-secondary);
  font-size: var(--text-caption);
  text-align: center;
}
.photo-actions {
  position: fixed;
  inset: auto 0 0;
  display: flex;
  justify-content: space-around;
  padding: var(--space-2) var(--space-4) calc(var(--space-2) + env(safe-area-inset-bottom));
  border-block-start: 1px solid var(--color-border-separator);
  background: var(--color-bg-surface);
}
.photo-actions svg {
  inline-size: 1.375rem;
  block-size: 1.375rem;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.75;
  stroke-linecap: round;
  stroke-linejoin: round;
}
```
::

### Dark

The default look is an inverse bubble: dark on light pages, light on dark ones, so it stands apart from every surface under it.

::demo{title="Player controls" scheme="dark" height="220"}
```html
<div class="player" role="group" aria-label="Player">
  <button type="button" data-variant="ghost" data-icon-only aria-label="Play" aria-keyshortcuts="K" interestfor="hint-play">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>
  </button>
  <div class="player-track" aria-hidden="true"><span></span></div>
  <span class="player-time">1:24 / 3:58</span>
  <button type="button" data-variant="ghost" data-icon-only aria-label="Mute" aria-keyshortcuts="M" interestfor="hint-mute">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4zM15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>
  </button>
  <button type="button" data-variant="ghost" data-icon-only aria-label="Captions" aria-keyshortcuts="C" interestfor="hint-captions">
    <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 10.5a2 2 0 1 0 0 3M17 10.5a2 2 0 1 0 0 3"/></svg>
  </button>
  <button type="button" data-variant="ghost" data-icon-only aria-label="Full screen" aria-keyshortcuts="F" interestfor="hint-full">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/></svg>
  </button>
</div>

<hint-popover id="hint-play">Play</hint-popover>
<hint-popover id="hint-mute">Mute</hint-popover>
<hint-popover id="hint-captions">Captions</hint-popover>
<hint-popover id="hint-full">Full screen</hint-popover>
```
```css
.player {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  inline-size: min(100%, 30rem);
  padding: var(--space-2);
  border-radius: var(--radius-xl);
  background: var(--color-bg-raised);
  box-shadow: var(--shadow-border);
}
.player svg {
  inline-size: 1.25rem;
  block-size: 1.25rem;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.75;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.player-track {
  flex: 1;
  block-size: 4px;
  margin-inline: var(--space-2);
  border-radius: var(--radius-full);
  background: var(--color-bg-active);
}
.player-track span {
  display: block;
  inline-size: 36%;
  block-size: 100%;
  border-radius: inherit;
  background: var(--color-accent-solid);
}
.player-time {
  color: var(--color-text-secondary);
  font-size: var(--text-caption);
  font-variant-numeric: tabular-nums;
}
```
::

### In a framework

The element is plain HTML, so templates use it as is. Vue and Nuxt treat it as a custom element through the site's module; React 19 passes `delay` and `closeDelay` as properties.

::tabs{sync="framework"}
```vue [Vue]
<template>
  <button type="button" :interestfor="`hint-${id}`" aria-keyshortcuts="Meta+S" @click="save">Save</button>
  <hint-popover :id="`hint-${id}`" :delay="300">Save changes</hint-popover>
</template>
```
```tsx [React]
export function SaveButton({ id, onSave }: { id: string; onSave: () => void }) {
  return (
    <>
      <button type="button" interestfor={`hint-${id}`} aria-keyshortcuts="Meta+S" onClick={onSave}>Save</button>
      <hint-popover id={`hint-${id}`} delay={300}>Save changes</hint-popover>
    </>
  )
}
```
::

## API

::api{tag="hint-popover"}
::

`open` reflects whether the hint is showing and can be set to show or hide it. `showPopover()`, `hidePopover()`, `togglePopover()` and `commandfor` commands work as on any popover; a hint opened this way anchors to its first trigger and closes on the next press elsewhere.

## Styling

The skin draws a small inverse bubble that grows out of its trigger. Everything the element exposes is a hook for your own look:

| Hook | What |
|---|---|
| `:state(open)` | Showing (also `:popover-open`) |
| `:state(starting)`, `:state(ending)` | The first frame of the entrance, and the exit while it runs |
| `:state(instant)` | Opening or closing without motion: keyboard focus, the delay group, a hint replaced by another, a hint open at load |
| `:state(side-top)`, `side-right`, `side-bottom`, `side-left` | The side of the trigger the hint landed on after flipping, in physical terms |
| `--transform-origin` | The point of the facing edge closest to the trigger's center, for scaling out of it |
| `--arrow-offset` | Where the trigger's center meets that edge, for `[data-part=arrow]` |
| `[data-part=shortcut]` | The shortcut the element adds; its `<kbd>` reads as secondary text |

The skin reads empty override hooks, so a theme can change the look without new selectors: `--hint-bg-override`, `--hint-color-override`, `--hint-radius-override`, `--hint-padding-block-override`, `--hint-padding-inline-override`, `--hint-max-width-override` and `--hint-arrow-size-override`.

::demo{title="Your look" height="200"}
```html
<button type="button" interestfor="hint-new">What's new</button>
<hint-popover id="hint-new" class="accent-hint">Dark mode for charts<span data-part="arrow"></span></hint-popover>
```
```css
.accent-hint {
  --hint-bg-override: var(--color-accent-solid);
  --hint-color-override: var(--color-text-on-accent);
  --hint-radius-override: var(--radius-full);
  --hint-padding-inline-override: var(--space-3);
  font-weight: var(--weight-medium);
}
```
::

Motion follows the tooltip recipe: `scale(0.97)` and opacity from `--transform-origin` over `--duration-tooltip` (125 ms) on `--ease-out`, and a shorter exit. Under reduced motion the hint only fades. In forced colors the bubble gets a real border and the arrow steps aside.

## Accessibility

::keyboard-map
---
keys:
  - keys: [Tab]
    action: Moving focus to a trigger shows its hint at once. Moving on closes it, and the next trigger's hint replaces it.
  - keys: [Shift, Tab]
    action: The same, backwards.
  - keys: [Escape]
    action: Closes the hint and leaves focus on the trigger. A dialog or menu under it stays open. The hint comes back once focus leaves the trigger and returns.
  - keys: [Enter]
    action: Activates the trigger as usual; its hint steps aside so it doesn't cover what the button opens.
---
::

- **Role and description.** The hint has the `tooltip` role and becomes the accessible description of every trigger that points at it, after any description you gave the trigger. Screen readers read "Save, button, Save changes". Triggers added later are described too, and when you change a trigger's `aria-describedby`, the element keeps your new list.
- **Shortcut.** The shortcut in the hint is hidden from screen readers, which announce it from the trigger's `aria-keyshortcuts`.
- **No double reading.** When the hint only repeats the trigger's name, as with icon buttons (`aria-label="Bold"` and a "Bold" hint), it isn't added as a description. The shortcut is still announced from `aria-keyshortcuts`.
- **Hoverable, dismissible, persistent** (WCAG 1.4.13). The pointer can cross the gap into the hint and rest there. Escape closes it without moving the pointer or focus. Nothing closes it on a timer.
- **Pointer only for the bonus.** A hint must never be the only place something is said. Every trigger needs its own accessible name, and touch users only see hints when they press and hold.
- **Disabled triggers** get no hint. Use `aria-disabled` when the hint explains why.
- **Pressing a trigger** hides its hint until the pointer leaves, and scrolling the page closes pointer hints. Triggers that scroll under a pointer that stays still wait for it to move.
- Follows the [APG tooltip pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/).

## Platform

::tiers{tag="hint-popover"}
::

- **Interest invokers** are native in Chromium. Load `webui.dev/polyfills` for Firefox and Safari: without it, hover and keyboard focus still work (the element tracks them itself), but the touch long press doesn't.
- **`popover="hint"`** ships in Chrome 151 and Firefox 153, and is in Safari Technology Preview. Elsewhere the hint is a manual popover, and the element closes sibling hints, handles Escape and closes on the next press elsewhere.
- **Anchor positioning** places and flips the hint. Without it, the element places the hint above or below its trigger each time it opens, kept inside the viewport.
- Exit animations need `overlay` transitions (Chromium). Elsewhere hints close at once.

## Patterns

::card-grid
:link-card{title="Tooltip" to="/patterns/tooltip" icon="info" description="Hints for a row of icon buttons, with shortcuts and an unavailable action."}
:link-card{title="Hover card" to="/patterns/hover-card" icon="layers" description="A preview with links and buttons, built on pop-over, for content a hint can't hold."}
::
