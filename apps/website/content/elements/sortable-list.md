---
title: Sortable list
description: Makes the items of a native list reorderable by dragging, with the keyboard and with move buttons, with announcements, lists that exchange items and the order as a form value.
tag: sortable-list
category: Collections
wave: W3
status: experimental
apg: https://www.w3.org/WAI/ARIA/apg/patterns/listbox/examples/listbox-rearrangeable/
---

`<sortable-list>` wraps your `<ul>` or `<ol>` and lets people put its items in the order they want. They drag a grip with a mouse, a finger or a pen, or they focus the grip and press Space, the arrow keys and Space again. Screen readers hear every step. Buttons anywhere on the page can move items too, which gives everyone a single-pointer way that doesn't need dragging (WCAG 2.5.7). Lists that share a `group` exchange items, like the columns of a board. With a `name`, the order goes to the server with its form. By default the element moves your nodes (keeping focus and playing media where the browser supports `moveBefore()`); with `mode="event"` it leaves the DOM to your framework and only reports the new order.

::demo{title="Today" height="400"}
```html
<section class="today" aria-labelledby="today-title">
  <h2 id="today-title">Today</h2>
  <sortable-list id="today">
    <ul aria-labelledby="today-title">
      <li data-value="standup" data-label="Standup notes">
        <button type="button" data-part="handle"></button>
        <span class="task"><strong>Standup notes</strong><small>9:30 · 10 min</small></span>
        <button type="button" commandfor="today" command="--move" data-to="up" aria-label="Move Standup notes up"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 10 4-4 4 4"/></svg></button>
        <button type="button" commandfor="today" command="--move" data-to="down" aria-label="Move Standup notes down"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></button>
      </li>
      <li data-value="review" data-label="Review the pricing page">
        <button type="button" data-part="handle"></button>
        <span class="task"><strong>Review the pricing page</strong><small>45 min</small></span>
        <button type="button" commandfor="today" command="--move" data-to="up" aria-label="Move Review the pricing page up"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 10 4-4 4 4"/></svg></button>
        <button type="button" commandfor="today" command="--move" data-to="down" aria-label="Move Review the pricing page down"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></button>
      </li>
      <li data-value="invoice" data-label="Send the October invoice">
        <button type="button" data-part="handle"></button>
        <span class="task"><strong>Send the October invoice</strong><small>5 min</small></span>
        <button type="button" commandfor="today" command="--move" data-to="up" aria-label="Move Send the October invoice up"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 10 4-4 4 4"/></svg></button>
        <button type="button" commandfor="today" command="--move" data-to="down" aria-label="Move Send the October invoice down"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></button>
      </li>
      <li data-value="workout" data-label="Evening run">
        <button type="button" data-part="handle"></button>
        <span class="task"><strong>Evening run</strong><small>18:00 · 5 km</small></span>
        <button type="button" commandfor="today" command="--move" data-to="up" aria-label="Move Evening run up"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 10 4-4 4 4"/></svg></button>
        <button type="button" commandfor="today" command="--move" data-to="down" aria-label="Move Evening run down"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></button>
      </li>
    </ul>
  </sortable-list>
</section>
```
```css
.today { inline-size: min(100%, 26rem); margin-inline: auto; }
.today h2 { margin: 0 0 var(--space-3); font-size: var(--text-heading); line-height: var(--leading-heading); }
.task { display: grid; flex: 1; min-inline-size: 0; }
.task strong { font-weight: var(--weight-medium); }
.task small { color: var(--color-text-secondary); font-size: var(--text-caption); }
.today svg { fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }
```
::

## Anatomy

::anatomy{tag="sortable-list"}
```html
<sortable-list name="priority">                   <!-- a group around your list -->
  <ul aria-label="Tasks">                         <!-- or any element with data-part="items" -->
    <li data-value="docs">                        <!-- every element child is an item; data-value is its value -->
      <button data-part="handle"></button>        <!-- optional grip; the element names it "Move Write docs" -->
      Write docs
    </li>
  </ul>
</sortable-list>

<!-- Move buttons: anywhere, or inside the items -->
<button commandfor="…" command="--move" data-to="up">Move up</button>
```
::

- **The list is yours.** The element takes the first `<ul>` or `<ol>` inside it, or the element you mark with `data-part="items"`, and every element child of it is an item. Items can be anything, and can be added or removed at any time.
- **Handles are optional.** With a `<button data-part="handle">` in each item, only the handle drags, and the rest of the item keeps its links and buttons. A handle without a name of its own (an icon, "⠿", or empty, when the skin draws the grip) is named "Move" and the item's text. Point `handle` at another selector to use your own grip.
- **Without handles**, the whole item drags, and on touch screens it waits for a long press, so the page still scrolls. Such items become the buttons themselves, which a `<ul>` can't hold: put them in a `<div data-part="items">`, as in the chips and photos below.
- **`data-value`** names each item in events and in the form value.
- **Name the list.** Put `aria-label` or `aria-labelledby` on the `<ul>` or `<ol>`, so screen readers say "Tasks, list, 4 items". The element itself is a group: a label on it names the group around the list, which suits a `<div data-part="items">` of chips or tiles.

## Examples

### Chips on a row

`orientation="horizontal"` lays the items out as a wrapping row of chips. Items without handles drag as a whole: press and drag with a mouse, press and hold on a touch screen, or focus a chip and use Space and the arrow keys. Left and Right follow what people see, in right-to-left pages too.

Chips without handles become buttons themselves, so they can't hold move buttons. For people who can't drag (WCAG 2.5.7), add the moves outside the list: a menu or a toolbar whose buttons run `--move` with `data-value` naming the chip, as in the [API](#api) below.

::demo{title="Pinned filters" height="200"}
```html
<div class="filters">
  <p id="filters-title">Pinned filters</p>
  <sortable-list orientation="horizontal" aria-labelledby="filters-title">
    <div data-part="items">
      <div data-value="mine">Assigned to me</div>
      <div data-value="urgent">Urgent</div>
      <div data-value="week">Due this week</div>
      <div data-value="bugs">Bugs</div>
      <div data-value="design">Needs design</div>
    </div>
  </sortable-list>
</div>
```
```css
.filters { display: grid; gap: var(--space-2); inline-size: min(100%, 32rem); margin-inline: auto; }
.filters p { margin: 0; color: var(--color-text-secondary); font-size: var(--text-caption); font-weight: var(--weight-medium); }
```
::

### Photos on a phone

`orientation="grid"` makes tiles. On a touch screen, hold a photo for a quarter of a second, then drag it; a quick swipe still scrolls the page. The lifted photo grows a little and casts a deeper shadow, and the others slide out of its way.

::demo{title="Album" device="phone" align="start"}
```html
<main class="album">
  <header>
    <h1 id="album-title">Iceland</h1>
    <p>Hold a photo, then drag it to change the order of the album.</p>
  </header>
  <sortable-list orientation="grid" name="photos" aria-labelledby="album-title">
    <div data-part="items">
      <div data-value="glacier" class="photo" aria-label="Glacier lagoon"></div>
      <div data-value="falls" class="photo" aria-label="Waterfall at dawn"></div>
      <div data-value="moss" class="photo" aria-label="Moss field"></div>
      <div data-value="beach" class="photo" aria-label="Black sand beach"></div>
      <div data-value="aurora" class="photo" aria-label="Northern lights"></div>
      <div data-value="church" class="photo" aria-label="Red church"></div>
      <div data-value="puffin" class="photo" aria-label="Puffins on a cliff"></div>
      <div data-value="road" class="photo" aria-label="Ring road at dusk"></div>
      <div data-value="hotspring" class="photo" aria-label="Hot spring"></div>
    </div>
  </sortable-list>
</main>
```
```css
.album { display: grid; gap: var(--space-4); padding: var(--space-4); }
.album h1 { margin: 0; font-size: var(--text-title); line-height: var(--leading-title); }
.album p { margin: var(--space-1) 0 0; color: var(--color-text-secondary); font-size: var(--text-caption); }
.album sortable-list { --sortable-list-tile-size-override: 6rem; --sortable-list-gap-override: var(--space-1); }
.photo { --hue: 220; }
.photo:nth-child(2) { --hue: 190; }
.photo:nth-child(3) { --hue: 140; }
.photo:nth-child(4) { --hue: 260; }
.photo:nth-child(5) { --hue: 160; }
.photo:nth-child(6) { --hue: 20; }
.photo:nth-child(7) { --hue: 45; }
.photo:nth-child(8) { --hue: 300; }
.photo:nth-child(9) { --hue: 200; }
.photo {
  aspect-ratio: 1;
  background:
    radial-gradient(60% 45% at 30% 25%, oklch(0.94 0.05 calc(var(--hue) + 40) / 0.9), transparent),
    linear-gradient(165deg, oklch(0.78 0.09 var(--hue)), oklch(0.42 0.1 calc(var(--hue) + 30)));
}
```
::

Each tile is named by its `aria-label` and becomes a button that screen readers call "draggable". In a grid, all four arrow keys move the photo. As with the chips, give people who can't drag a way to move a photo outside the tile: for example a "Move earlier" and "Move later" pair in the photo's menu, running `--move` with `data-value` and `data-to="up"` or `"down"`.

### Lists that exchange items

Lists with the same `group` share items: drag a card to another column, or press Left and Right while you carry it with the keyboard. An empty list still takes items, `:state(over)` marks the list the item hovers, and the announcements name the list. `reorder` fires on each list whose order changed. The [kanban pattern](/patterns/kanban) builds a full board from this.

::demo{title="Board" height="460" align="start"}
```html
<div class="board">
  <div class="board-column">
    <h3 id="board-todo-title">To do</h3>
    <sortable-list id="board-todo" group="board">
      <ul aria-labelledby="board-todo-title">
        <li data-value="copy" data-label="Write the launch email">
          <button type="button" data-part="handle"></button>
          <span class="card-title">Write the launch email</span>
          <span class="moves">
            <button type="button" commandfor="board-todo" command="--move" data-to="previous-list" aria-label="Move Write the launch email to the previous column"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m10 4-4 4 4 4"/></svg></button>
            <button type="button" commandfor="board-todo" command="--move" data-to="up" aria-label="Move Write the launch email up"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 10 4-4 4 4"/></svg></button>
            <button type="button" commandfor="board-todo" command="--move" data-to="down" aria-label="Move Write the launch email down"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></button>
            <button type="button" commandfor="board-todo" command="--move" data-to="next-list" aria-label="Move Write the launch email to the next column"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 4 4 4-4 4"/></svg></button>
          </span>
        </li>
        <li data-value="icons" data-label="Export app icons">
          <button type="button" data-part="handle"></button>
          <span class="card-title">Export app icons</span>
          <span class="moves">
            <button type="button" commandfor="board-todo" command="--move" data-to="previous-list" aria-label="Move Export app icons to the previous column"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m10 4-4 4 4 4"/></svg></button>
            <button type="button" commandfor="board-todo" command="--move" data-to="up" aria-label="Move Export app icons up"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 10 4-4 4 4"/></svg></button>
            <button type="button" commandfor="board-todo" command="--move" data-to="down" aria-label="Move Export app icons down"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></button>
            <button type="button" commandfor="board-todo" command="--move" data-to="next-list" aria-label="Move Export app icons to the next column"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 4 4 4-4 4"/></svg></button>
          </span>
        </li>
        <li data-value="faq" data-label="Update the FAQ">
          <button type="button" data-part="handle"></button>
          <span class="card-title">Update the FAQ</span>
          <span class="moves">
            <button type="button" commandfor="board-todo" command="--move" data-to="previous-list" aria-label="Move Update the FAQ to the previous column"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m10 4-4 4 4 4"/></svg></button>
            <button type="button" commandfor="board-todo" command="--move" data-to="up" aria-label="Move Update the FAQ up"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 10 4-4 4 4"/></svg></button>
            <button type="button" commandfor="board-todo" command="--move" data-to="down" aria-label="Move Update the FAQ down"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></button>
            <button type="button" commandfor="board-todo" command="--move" data-to="next-list" aria-label="Move Update the FAQ to the next column"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 4 4 4-4 4"/></svg></button>
          </span>
        </li>
      </ul>
    </sortable-list>
  </div>
  <div class="board-column">
    <h3 id="board-doing-title">Doing</h3>
    <sortable-list id="board-doing" group="board">
      <ul aria-labelledby="board-doing-title">
        <li data-value="video" data-label="Record the demo video">
          <button type="button" data-part="handle"></button>
          <span class="card-title">Record the demo video</span>
          <span class="moves">
            <button type="button" commandfor="board-todo" command="--move" data-to="previous-list" aria-label="Move Record the demo video to the previous column"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m10 4-4 4 4 4"/></svg></button>
            <button type="button" commandfor="board-todo" command="--move" data-to="up" aria-label="Move Record the demo video up"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 10 4-4 4 4"/></svg></button>
            <button type="button" commandfor="board-todo" command="--move" data-to="down" aria-label="Move Record the demo video down"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></button>
            <button type="button" commandfor="board-todo" command="--move" data-to="next-list" aria-label="Move Record the demo video to the next column"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 4 4 4-4 4"/></svg></button>
          </span>
        </li>
      </ul>
    </sortable-list>
  </div>
  <div class="board-column">
    <h3 id="board-done-title">Done</h3>
    <sortable-list id="board-done" group="board">
      <ul aria-labelledby="board-done-title"></ul>
    </sortable-list>
  </div>
</div>
```
```css
.board {
  display: grid;
  grid-template-columns: repeat(3, minmax(13rem, 1fr));
  gap: var(--space-3);
  align-items: start;
  inline-size: min(100%, 48rem);
  margin-inline: auto;
  overflow-x: auto;
}
.board h3 {
  margin: 0 0 var(--space-2) var(--space-2);
  color: var(--color-text-secondary);
  font-size: var(--text-caption);
  font-weight: var(--weight-semibold);
  line-height: var(--leading-caption);
}
.board li { flex-wrap: wrap; }
.card-title { flex: 1; min-inline-size: 0; }
.moves { display: flex; flex-basis: 100%; justify-content: flex-end; margin-block-start: calc(var(--space-1) * -1); }
.moves button { --button-height: var(--control-height-sm); --button-padding: var(--space-1); background-color: transparent; box-shadow: none; color: var(--color-text-secondary); }
.moves svg { fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }
.moves [data-to$="-list"] svg:dir(rtl) { scale: -1 1; }
```
::

Move buttons work across lists too. `data-to="next-list"` and `data-to="previous-list"` move the item to the end of the neighboring list of its group, and `data-list="done"` to the list with that id. Any list of the group takes the command, so a card's buttons keep working after the card changes lists: here they all point at the first column.

### A ranked choice in a form

With a `name`, the list is a form control: the form data gets one entry per item, in order, from each item's `data-value`. Like a native control it fires `input` and `change` when a person changes the order, and its read-only `value` property holds the order as an array. Reset puts the first order back, even for items that moved to another list of the group, and going back to the page restores the order people left.

::demo{title="Poll" height="420"}
```html
<form class="poll">
  <fieldset>
    <legend>Rank the talks you want to see</legend>
    <sortable-list id="talks" name="talks">
      <ol aria-label="Talks, most wanted first">
        <li data-value="css" data-label="Container queries in practice">
          <button type="button" data-part="handle"></button> Container queries in practice
          <button type="button" commandfor="talks" command="--move" data-to="up" aria-label="Move Container queries in practice up"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 10 4-4 4 4"/></svg></button>
          <button type="button" commandfor="talks" command="--move" data-to="down" aria-label="Move Container queries in practice down"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></button>
        </li>
        <li data-value="a11y" data-label="Screen readers for sighted developers">
          <button type="button" data-part="handle"></button> Screen readers for sighted developers
          <button type="button" commandfor="talks" command="--move" data-to="up" aria-label="Move Screen readers for sighted developers up"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 10 4-4 4 4"/></svg></button>
          <button type="button" commandfor="talks" command="--move" data-to="down" aria-label="Move Screen readers for sighted developers down"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></button>
        </li>
        <li data-value="motion" data-label="Springs without a library">
          <button type="button" data-part="handle"></button> Springs without a library
          <button type="button" commandfor="talks" command="--move" data-to="up" aria-label="Move Springs without a library up"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 10 4-4 4 4"/></svg></button>
          <button type="button" commandfor="talks" command="--move" data-to="down" aria-label="Move Springs without a library down"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></button>
        </li>
        <li data-value="perf" data-label="The last 100 ms of INP">
          <button type="button" data-part="handle"></button> The last 100 ms of INP
          <button type="button" commandfor="talks" command="--move" data-to="up" aria-label="Move The last 100 ms of INP up"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 10 4-4 4 4"/></svg></button>
          <button type="button" commandfor="talks" command="--move" data-to="down" aria-label="Move The last 100 ms of INP down"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></button>
        </li>
      </ol>
    </sortable-list>
  </fieldset>
  <div class="poll-actions">
    <button type="reset">Start over</button>
    <button type="submit" data-variant="solid">Send my ranking</button>
  </div>
  <output class="poll-output" aria-live="polite"></output>
</form>
```
```css
.poll { display: grid; gap: var(--space-4); inline-size: min(100%, 28rem); margin-inline: auto; }
.poll fieldset { margin: 0; padding: 0; border: 0; }
.poll legend { margin-block-end: var(--space-3); font-weight: var(--weight-semibold); }
.poll-actions { display: flex; justify-content: flex-end; gap: var(--space-3); }
.poll-output { color: var(--color-text-secondary); font-size: var(--text-caption); }
.poll svg { fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }
```
```js
const form = document.querySelector('.poll')
form.addEventListener('submit', (event) => {
  event.preventDefault()
  const ranking = new FormData(form).getAll('talks')
  form.querySelector('output').textContent = `Sent: ${ranking.join(', ')}`
})
```
::

A disabled `<sortable-list>`, or one inside a disabled fieldset, stops dragging and moving and leaves the form data, like any disabled control.

### Framework mode

In `mode="event"` the element never keeps a move in the DOM. After a drop it puts the item back where your framework rendered it and fires `reorder`; you store `event.detail.order` and render. `--move` works the same way. Here a plain script plays the framework:

::demo{title="Event mode" height="360"}
```html
<sortable-list id="queue" class="queue" mode="event">
  <ul aria-label="Up next"></ul>
</sortable-list>
<p class="queue-state"></p>
```
```css
.queue { inline-size: min(100%, 22rem); margin-inline: auto; }
.queue-state { margin: var(--space-3) auto 0; inline-size: min(100%, 22rem); color: var(--color-text-secondary); font-size: var(--text-caption); }
.queue svg { fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }
```
```js
const list = document.querySelector('.queue')
const state = document.querySelector('.queue-state')
let songs = ['Night drive', 'Blue hour', 'Paper planes', 'Low tide']
const rendered = new Map()

function icon(path) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 16 16')
  svg.setAttribute('aria-hidden', 'true')
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  line.setAttribute('d', path)
  svg.append(line)
  return svg
}

function moveButton(song, to, path) {
  const button = document.createElement('button')
  button.type = 'button'
  button.setAttribute('commandfor', 'queue')
  button.setAttribute('command', '--move')
  button.dataset.to = to
  button.setAttribute('aria-label', `Move ${song} ${to}`)
  button.append(icon(path))
  return button
}

// Like a keyed framework: one node per song, reused on every render.
function itemFor(song) {
  if (rendered.has(song)) return rendered.get(song)
  const item = document.createElement('li')
  item.dataset.value = song
  const handle = document.createElement('button')
  handle.type = 'button'
  handle.dataset.part = 'handle'
  item.append(handle, ` ${song}`, moveButton(song, 'up', 'm4 10 4-4 4 4'), moveButton(song, 'down', 'm4 6 4 4 4-4'))
  rendered.set(song, item)
  return item
}

function render() {
  const focused = document.activeElement
  list.querySelector('ul').replaceChildren(...songs.map(itemFor))
  if (focused instanceof HTMLElement && focused !== document.activeElement && list.contains(focused)) focused.focus()
  state.textContent = `State: ${songs.join(' → ')}`
}

list.addEventListener('reorder', (event) => {
  songs = event.detail.order
  render()
})
render()
```
::

The same in Vue and React. Key items by their value, so the framework moves nodes instead of rebuilding them:

```vue [Queue.vue]
<script setup lang="ts">
import { ref } from 'vue'
const songs = ref(['Night drive', 'Blue hour', 'Paper planes', 'Low tide'])
</script>

<template>
  <sortable-list id="queue" mode="event" @reorder="songs = $event.detail.order">
    <ul aria-label="Up next">
      <li v-for="song in songs" :key="song" :data-value="song">
        <button type="button" data-part="handle"></button> {{ song }}
        <button type="button" commandfor="queue" command="--move" data-to="up" :aria-label="`Move ${song} up`">↑</button>
        <button type="button" commandfor="queue" command="--move" data-to="down" :aria-label="`Move ${song} down`">↓</button>
      </li>
    </ul>
  </sortable-list>
</template>
```

```tsx [Queue.tsx]
import { useState } from 'react'

export function Queue() {
  const [songs, setSongs] = useState(['Night drive', 'Blue hour', 'Paper planes', 'Low tide'])
  return (
    <sortable-list id="queue" mode="event" onreorder={(event) => setSongs(event.detail.order)}>
      <ul aria-label="Up next">
        {songs.map((song) => (
          <li key={song} data-value={song}>
            <button type="button" data-part="handle" /> {song}
            <button type="button" commandFor="queue" command="--move" data-to="up" aria-label={`Move ${song} up`}>↑</button>
            <button type="button" commandFor="queue" command="--move" data-to="down" aria-label={`Move ${song} down`}>↓</button>
          </li>
        ))}
      </ul>
    </sortable-list>
  )
}
```

In `mode="event"` a form reset leaves the DOM to you as well: the element doesn't reorder anything or fire `reorder`. Listen for the form's own `reset` event and render the first order again. `input` and `change` don't fire in this mode either, because the order changes only when you render it.

### Refusing a move

`beforereorder` fires before a drop or a move lands, on every list whose order would change. Cancel it and the item flies back to where it was. Nothing else happens: no `reorder`, no change to the form value.

```js
const board = document.querySelector('.board')
board.addEventListener('beforereorder', (event) => {
  const { toList, item } = event.detail
  if (toList.id === 'board-done' && item.matches('[data-blocked]')) event.preventDefault()
})
```

### Your language

The announcements and the handle names are English by default. Give `announcements` your strings as JSON, with `{item}`, `{position}`, `{total}` and `{list}` in them, or give several languages and let the closest `lang` pick. Numbers follow the language's digits.

```html
<sortable-list lang="de" announcements='{
  "de": {
    "start": "{item} aufgenommen. Position {position} von {total}.",
    "over": "{item} verschoben auf Position {position} von {total}.",
    "drop": "{item} abgelegt auf Position {position} von {total}.",
    "cancel": "Abgebrochen. {item} zurück auf Position {position} von {total}.",
    "move": "{item} verschoben auf Position {position} von {total}.",
    "instructions": "Zum Aufnehmen Leertaste oder Eingabe drücken. Mit den Pfeiltasten verschieben, mit Leertaste oder Eingabe ablegen, mit Escape abbrechen.",
    "handle": "{item} verschieben"
  }
}'>
```

## API

::api{tag="sortable-list"}
::

`reorder` and `beforereorder` carry the same detail:

| Field | What |
| --- | --- |
| `item` | The item that moved. |
| `value` | Its `data-value`. |
| `from`, `to` | Its index before, in the list it left, and after, in the list it landed in. |
| `fromList`, `toList` | The `<sortable-list>` elements (the same one for a move within a list). |
| `order` | This list's `data-value`s in the new order. A move between lists fires on both, each with its own order. |
| `items` | This list's items in the new order. |
| `reason` | `drag` (pointer, touch or keyboard) or `command` (a `--move` button). |

The read-only `value` property is the order as an array of `data-value`s, the same entries the form submits. `input` and `change` fire after `reorder` when a person's drag or move changed the order (in `mode="dom"`), so form libraries and autosave see the change like any other field.

`--move` reads the item from `data-value`, or takes the item the button sits in. `data-to` is `up`, `down`, `start`, `end`, an index from 0, `previous-list` or `next-list`; `data-list` names another list of the same group by id (its default `data-to` is `end`).

## Styling

The element sets states; the skin (or your CSS) draws everything. The list and its items are yours, so style them directly.

| State | When |
| --- | --- |
| `:state(dragging)` | An item of this list's group is being dragged, on every list of the group. |
| `:state(over)` | The dragged item is in this list right now: the drop target of a board. |
| `:state(instant)` | The drag was picked up with the keyboard; skip lift animations. |
| `:state(empty)` | The list has no items. |
| `:state(disabled)` | `disabled` is set, or a fieldset around the list is disabled. |

| Hook | On | When |
| --- | --- | --- |
| `[data-dnd-dragging]` | the item | While it follows the pointer, in the top layer (as a manual popover). |
| `[data-dnd-dropping]` | the item | While it lands, over 250 ms. |
| `[data-dnd-placeholder]` | an invisible copy | The slot the item will land in. The skin draws it with `::after`. |
| `[aria-pressed="true"]` | the handle | While its item is lifted. |
| `[aria-disabled="true"]` | a `--move` button | The move would do nothing (the item is at that end). The button stays focusable. |

| Skin token | Default | |
| --- | --- | --- |
| `--sortable-list-gap`, `-padding`, `-radius`, `-bg`, `-shadow` | a surface card with 2px between rows | the list |
| `--sortable-list-item-height`, `-item-padding`, `-item-radius`, `-item-bg`, `-item-shadow` | `--control-height-md` rows, concentric radius | each item |
| `--sortable-list-lift-bg`, `-lift-shadow`, `-lift-scale` | raised material, `--shadow-4`, `1.02` | the lifted item |
| `--sortable-list-slot-bg` | `--color-bg-hover` | the slot it leaves |
| `--sortable-list-empty-height` | one row | an empty list, which still takes drops |
| `--sortable-list-tile-size` | `7.5rem` | the smallest grid column |
| `--sortable-list-handle-size` | `--control-height-sm` | the grip; 44px of touch target on coarse pointers |

Set the `-override` of any token on an ancestor, for example `--sortable-list-item-bg-override: var(--color-bg-surface)` for cards. Orientations change the defaults: chips on a row for `horizontal`, bordered tiles for `grid`.

In motion, other items make room over 250 ms `--ease-out`, the drop lands over the same 250 ms, and the lifted item grows 2% (4% for tiles) over 160 ms. With the keyboard, the carried item and its neighbors jump from place to place and nothing grows (`:state(instant)`); under reduced motion everything moves at once. Move buttons pressed with a pointer glide the same way; pressed with the keyboard, they are instant.

## Accessibility

::keyboard-map
---
keys:
  - keys: [Tab]
    action: Moves to the next grip, or item without handles. Every grip is a button described by the drag instructions.
  - keys: [Space, Enter]
    action: Picks the item up; pressed again, drops it where it is.
  - keys: [ArrowUp, ArrowDown, ArrowLeft, ArrowRight]
    action: While carrying an item, moves it to the neighboring place in that direction, into the next list of a group too. The item and its neighbors jump, without sliding.
  - keys: [Escape]
    action: Puts the item back where it was picked up, in its own list.
  - keys: [Enter, Space]
    action: On a move button, moves the item one step, to an end, or to another list. Focus stays on the button, which travels with its item.
---
::

- **Announcements.** Picking up, every move, dropping and canceling are announced through a polite live region: "Picked up Write docs. Position 1 of 3." With a `group`, they name the list: "Write docs moved to position 1 of 4 in Done." Move buttons announce their move the same way. The region follows focus into a modal `<dialog>`, so a list inside one is heard too. Names come from the item's `aria-label`, `aria-labelledby` or `data-label`, else its text without buttons and hidden decoration.
- **Handles.** Each grip is a plain button with an accessible description of the keys, and `aria-pressed="true"` only while its item is lifted. An empty or icon-only grip is named "Move" and the item's name; give it your own `aria-label` to change that, at any time.
- **A way that doesn't need dragging** (WCAG 2.5.7). Add move buttons: up and down in a list, previous and next in a board. They are real buttons with `commandfor`, get `aria-disabled` where they would do nothing, keep focus, and work in every browser with invoker commands (or the polyfill).
- **Touch.** A drag starts after a 250 ms press, so a quick swipe still scrolls the page. Grips own the gesture (they never scroll, select text or show the callout); items without grips keep their text unselectable on touch screens only. Auto-scroll moves the page or the list while you drag near its edge.
- **Focus.** While you carry an item with the keyboard, focus stays on its grip, and after the drop too. Move buttons keep focus as their item moves: with `moveBefore()` (Chromium, Firefox) moved nodes keep focus, playing media and iframes; elsewhere the element gives focus back to the button. During a pointer drag, the library moves the dragged item with a plain insert, so a video playing inside it pauses.
- **Lists.** Items with grips stay list items, so screen readers still count them. Items without grips become buttons: hold them in a `<div data-part="items">`, not in a `<ul>`.

## Platform

::tiers{tag="sortable-list"}
::

Drag and drop runs on pointer events and the popover top layer, in every current browser. `moveBefore()` keeps state where it exists and falls back to a plain move elsewhere. Move buttons use invoker commands: load `webui.dev/polyfills` for Safari before 26.2 and Firefox before 144. Under a strict `style-src`, the element adopts the styles the drag needs as a constructable stylesheet, so no style exemption is needed.

## Patterns

::card-grid
:pattern-card{name="sortable"}
:pattern-card{name="kanban"}
::
