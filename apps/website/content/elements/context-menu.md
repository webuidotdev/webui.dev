---
title: Context menu
description: A menu of actions for a region that opens at the pointer on a right-click, next to the focused item on Shift+F10 or the Menu key, and on a long press with a lifted preview of the pressed item.
tag: context-menu
category: Overlays
wave: W2
status: experimental
apg: https://www.w3.org/WAI/ARIA/apg/patterns/menubar/
---

`<context-menu>` turns a native popover into the menu a region shows on a right-click. You point it at the region with `for`, fill it with `<button>`s, and it does the rest. A right-click opens it at the pointer, flipping above or before the pointer near the edges. Shift+F10 or the Menu key opens it under the focused item. On a touch screen, a long press opens it with a lifted copy of the pressed item over the dimmed page, as on iOS. Every `select` event tells you which item the menu acted on. The menu itself works like [`<dropdown-menu>`](/elements/dropdown-menu): arrow keys, typing to jump, check and radio items, and submenus.

::demo{title="Files" height="520" align="start"}
```html
<ul id="files" class="files" aria-label="Files">
  <li tabindex="0" data-context-item data-name="Launch plan.pdf">
    <span class="file-badge" data-kind="pdf" aria-hidden="true">PDF</span>
    <span class="file-name">Launch plan.pdf</span>
    <span class="file-meta">2.4 MB</span>
  </li>
  <li tabindex="0" data-context-item data-name="Budget 2027.xlsx">
    <span class="file-badge" data-kind="sheet" aria-hidden="true">XLS</span>
    <span class="file-name">Budget 2027.xlsx</span>
    <span class="file-meta">88 KB</span>
  </li>
  <li tabindex="0" data-context-item data-name="Team offsite.jpg">
    <span class="file-badge" data-kind="image" aria-hidden="true">JPG</span>
    <span class="file-name">Team offsite.jpg</span>
    <span class="file-meta">4.1 MB</span>
  </li>
  <li tabindex="0" data-context-item data-name="Meeting notes.md">
    <span class="file-badge" aria-hidden="true">MD</span>
    <span class="file-name">Meeting notes.md</span>
    <span class="file-meta">3 KB</span>
  </li>
</ul>
<p class="files-status" role="status"></p>

<context-menu id="file-menu" for="files" popover>
  <div data-part="preview"></div>
  <button type="button" value="open"><span>Open</span></button>
  <button type="button" value="rename" aria-keyshortcuts="F2"><span>Rename</span><kbd aria-hidden="true">F2</kbd></button>
  <button type="button" value="duplicate"><span>Duplicate</span></button>
  <button type="button" commandfor="move-menu" command="toggle-popover"><span>Move to</span></button>
  <hr>
  <button type="button" role="menuitemcheckbox" aria-checked="false" value="star"><span>Starred</span></button>
  <button type="button" value="share" aria-disabled="true"><span>Share…</span></button>
  <hr>
  <button type="button" value="delete" data-tone="danger"><span>Move to trash</span></button>
</context-menu>

<dropdown-menu id="move-menu" popover>
  <button type="button" value="projects"><span>Projects</span></button>
  <button type="button" value="archive"><span>Archive</span></button>
  <button type="button" value="shared"><span>Shared with me</span></button>
</dropdown-menu>
```
```css
.files {
  display: grid;
  gap: 2px;
  inline-size: min(100%, 30rem);
  margin: 0 auto;
  padding: var(--space-1);
  list-style: none;
  border-radius: var(--radius-xl);
  background: var(--color-bg-surface);
  box-shadow: var(--shadow-border);
}

.files li {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-block-size: var(--control-height-lg);
  padding: var(--space-1) var(--space-3);
  border-radius: var(--radius-lg);
  font-size: var(--text-control);
  cursor: default;
  user-select: none;
  -webkit-user-select: none;
}

@media (hover: hover) {
  .files li:hover { background: var(--color-bg-hover); }
}

.files li:focus-visible { outline: 2px solid var(--color-border-focus); outline-offset: -2px; }

.file-badge {
  display: grid;
  place-items: center;
  flex: none;
  inline-size: 2.25rem;
  block-size: 1.75rem;
  border-radius: var(--radius-md);
  background: var(--color-bg-sunken);
  color: var(--color-text-secondary);
  font-size: 0.6875rem;
  font-weight: var(--weight-semibold);
  letter-spacing: var(--tracking-wide);
}

.file-badge[data-kind="pdf"] { background: var(--color-danger-subtle-bg); color: var(--color-danger-text); }
.file-badge[data-kind="sheet"] { background: var(--color-success-subtle-bg); color: var(--color-success-text); }
.file-badge[data-kind="image"] { background: var(--color-info-subtle-bg); color: var(--color-info-text); }

.file-name { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.file-meta { margin-inline-start: auto; color: var(--color-text-secondary); font-variant-numeric: tabular-nums; }
.files-status { min-block-size: 1.5em; margin: var(--space-3) auto 0; inline-size: min(100%, 30rem); color: var(--color-text-secondary); font-size: var(--text-caption); }
```
```js [files.js]
const status = document.querySelector('.files-status')
const menu = document.getElementById('file-menu')

// One listener for the menu and its submenu: `target` is the file the menu acts on.
document.addEventListener('select', (event) => {
  const file = (event.detail.target ?? menu.target)?.dataset.name
  if (!file) return
  const actions = {
    open: `Opened ${file}`,
    rename: `Renaming ${file}`,
    duplicate: `Duplicated ${file}`,
    star: event.detail.checked ? `Starred ${file}` : `Unstarred ${file}`,
    delete: `Moved ${file} to the trash`,
  }
  status.textContent = actions[event.detail.value] ?? `Moved ${file} to ${event.detail.item.textContent.trim()}`
})

// The shortcut the menu shows works on the focused file too.
document.getElementById('files').addEventListener('keydown', (event) => {
  const file = event.target.closest('[data-context-item]')?.dataset.name
  if (event.key !== 'F2' || !file) return
  event.preventDefault()
  status.textContent = `Renaming ${file}`
})
```
::

## Anatomy

::anatomy{tag="context-menu"}
```html
<!-- The region: right-clicks, keys and long presses inside it open the menu -->
<ul id="files">
  <li tabindex="0">report.pdf</li>          <!-- a target: the item the menu acts on -->
</ul>

<!-- The host is the menu and the popover; `for` names the region -->
<context-menu for="files" popover>
  <div data-part="preview"></div>           <!-- preview: a long press shows a copy of the item here -->
  <button type="button"><span>Rename</span></button>                          <!-- item -->
  <button type="button" role="menuitemcheckbox" aria-checked="false"><span>Starred</span></button>
  <hr>                                                                         <!-- separator -->
  <button type="button" commandfor="move" command="toggle-popover"><span>Move to</span></button>
</context-menu>

<!-- A submenu: a dropdown menu, opened by an item -->
<dropdown-menu id="move" popover>…</dropdown-menu>
```
::

- **The region** is the element whose id `for` names, like `<label for>`. Without `for`, it is the menu's parent element. Right-clicks, Shift+F10, the Menu key and long presses anywhere inside it open the menu. When regions nest, the innermost one wins.
- **The target** is the item the menu acts on: the closest `[data-context-item]` to the pointer or the focused element, inside the region. A region that marks none falls back to the closest `li`, `tr` or element with the role `row`, `option`, `gridcell` or `treeitem`. Once a region marks some items, only those are targets, so a day label in a message list isn't one. It is `event.detail.target` in `select`, and the menu's `target` property while it is open. It is `null` when the press or focus wasn't on an item. Give items `tabindex="0"` (or use focusable rows) so keyboard users can reach them.
- **The host is the menu.** It has `role="menu"`, sits in the top layer, and draws the surface. Write `popover` on it. Without the attribute the element adds `popover="auto"` and warns in development. When the region is inside a modal `<dialog>`, put the menu in the dialog too: a modal makes everything outside it inert, so a menu outside stays closed and the browser's own menu shows.
- **Items** are its children and its groups' children: `<button>`s (they get `role="menuitem"`), or elements with `role="menuitem"`, `menuitemcheckbox` or `menuitemradio`. Groups, separators, shortcuts and icons work as in [`<dropdown-menu>`](/elements/dropdown-menu#anatomy).
- **The preview part** is optional. On a long press, the element puts a copy of the target in it and shows it lifted over the dimmed page, with the menu beside it. Without it, a long press opens the menu under the pressed item.
- **Submenus** are `<dropdown-menu>`s opened by an item with `commandfor`. They can live anywhere in the document.

## Examples

### A text editor

A region doesn't need items. Here the menu acts on the editor and its selection, and the target is `null`. Right-click the draft, or select a few words first.

Replacing the browser's menu on editable text takes away spelling suggestions and the system's text services. Only do it when your editor offers what people need there, at least Cut, Copy and Paste, as this one does.

::demo{title="Draft" height="400" align="start"}
```html
<article class="draft">
  <header class="draft-bar">
    <span class="draft-title">Release notes</span>
    <span class="draft-state">Saved</span>
  </header>
  <div id="draft" class="draft-body" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Release notes" spellcheck="false">
    The new menus open where you are working: at the pointer, beside the focused row, or over a lifted preview when you press and hold on a phone.
  </div>
</article>

<context-menu id="draft-menu" for="draft" popover>
  <button type="button" value="cut"><span>Cut</span></button>
  <button type="button" value="copy"><span>Copy</span></button>
  <button type="button" value="paste"><span>Paste</span></button>
  <hr>
  <button type="button" value="select-all"><span>Select all</span></button>
  <hr>
  <div role="group">
    <span>Change case</span>
    <button type="button" value="upper"><span>UPPERCASE</span></button>
    <button type="button" value="lower"><span>lowercase</span></button>
    <button type="button" value="title"><span>Title Case</span></button>
  </div>
</context-menu>
```
```css
.draft {
  inline-size: min(100%, 34rem);
  margin: 0 auto;
  border-radius: var(--radius-xl);
  background: var(--color-bg-surface);
  box-shadow: var(--shadow-border);
}

.draft-bar {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: var(--space-3) var(--space-4);
  border-block-end: 1px solid var(--color-border-separator);
}

.draft-title { font-weight: var(--weight-semibold); }
.draft-state { color: var(--color-text-secondary); font-size: var(--text-caption); }

.draft-body {
  min-block-size: 9rem;
  padding: var(--space-4);
  line-height: var(--leading-body);
  text-wrap: pretty;
  outline: none;
}

.draft-body:focus-visible { box-shadow: inset 0 0 0 2px var(--color-border-focus); border-radius: 0 0 var(--radius-xl) var(--radius-xl); }
```
```js [draft.js]
const draft = document.getElementById('draft')
const menu = document.getElementById('draft-menu')
let saved = null

// Remember the selection inside the draft before the menu takes focus.
menu.addEventListener('beforetoggle', (event) => {
  if (event.newState !== 'open') return
  const selection = getSelection()
  saved = selection.rangeCount && draft.contains(selection.anchorNode) ? selection.getRangeAt(0).cloneRange() : null
})

const cases = {
  upper: (text) => text.toUpperCase(),
  lower: (text) => text.toLowerCase(),
  title: (text) => text.toLowerCase().replace(/(^|\s)\p{L}/gu, (letter) => letter.toUpperCase()),
}

/** Puts text in place of the range, as a text node. */
function replace(range, text) {
  range.deleteContents()
  range.insertNode(document.createTextNode(text))
  draft.normalize()
}

menu.addEventListener('select', async (event) => {
  const { value } = event.detail
  const range = saved ?? document.createRange()
  if (!saved) range.selectNodeContents(draft)
  if (value === 'copy' || value === 'cut') await navigator.clipboard?.writeText(range.toString())
  if (value === 'cut' && saved) replace(range, '')
  if (value === 'paste') {
    // The browser asks for permission; without it, nothing is pasted.
    const text = await navigator.clipboard?.readText?.().catch(() => null)
    if (text) {
      if (!saved) range.collapse(false)
      replace(range, text)
    }
  }
  if (value === 'select-all') {
    range.selectNodeContents(draft)
    // Once the menu has closed and focus is back in the draft.
    menu.addEventListener('toggle', () => getSelection().setBaseAndExtent(draft, 0, draft, draft.childNodes.length), { once: true })
  }
  if (cases[value]) replace(range, cases[value](range.toString()))
})
```
::

### Long press with a preview

On a phone, press and hold a photo. It lifts out of the grid over the dimmed page, and the menu opens beside it: under it, above it near the bottom of the screen, or with the photo moved over when there is room on neither side. Slide onto an action and let go to pick it, or lift first and tap. A tap outside or on the photo closes the menu, and the photo settles back into its place. With a mouse, right-click opens the same menu at the pointer.

::demo{title="Photos" device="phone" padding="0"}
```html
<main class="album">
  <header class="album-head">
    <h2>Lisbon</h2>
    <p>September · 9 photos</p>
  </header>
  <ul id="album" class="album-grid" aria-label="Photos">
    <li tabindex="0" aria-label="Tram at dawn"></li>
    <li tabindex="0" aria-label="Tiled facade"></li>
    <li tabindex="0" aria-label="River at dusk"></li>
    <li tabindex="0" aria-label="Rooftops"></li>
    <li tabindex="0" aria-label="Pastel de nata"></li>
    <li tabindex="0" aria-label="Harbor lights"></li>
    <li tabindex="0" aria-label="Garden steps"></li>
    <li tabindex="0" aria-label="Lighthouse"></li>
    <li tabindex="0" aria-label="Street at night"></li>
  </ul>
</main>

<context-menu class="album-menu" for="album" popover>
  <div data-part="preview"></div>
  <button type="button" value="share">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13"/></svg>
    <span>Share</span>
  </button>
  <button type="button" value="favorite">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>
    <span>Favorite</span>
  </button>
  <button type="button" value="copy">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 8h11v12H8zM5 16V4h11"/></svg>
    <span>Copy</span>
  </button>
  <hr>
  <button type="button" value="delete" data-tone="danger">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>
    <span>Delete</span>
  </button>
</context-menu>
```
```css
.album { padding: var(--space-4) var(--space-4) var(--space-6); }
.album-head h2 { margin: 0; font-size: var(--text-title); line-height: var(--leading-title); }
.album-head p { margin: var(--space-1) 0 var(--space-4); color: var(--color-text-secondary); font-size: var(--text-caption); }

.album-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 3px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.album-grid li {
  aspect-ratio: 1;
  border-radius: var(--radius-sm);
  background: linear-gradient(150deg, var(--from), var(--to));
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}

/* The press shrinks the photo while the finger rests, then the preview lifts it. */
@media (prefers-reduced-motion: no-preference) {
  .album-grid li { transition: scale var(--duration-press) var(--ease-out); }
  .album-grid li:active { scale: var(--press-scale); transition-duration: 500ms; }
}

.album-menu svg { fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }

.album-grid li:nth-child(1) { --from: oklch(0.83 0.1 70); --to: oklch(0.6 0.15 40); }
.album-grid li:nth-child(2) { --from: oklch(0.8 0.08 230); --to: oklch(0.5 0.13 250); }
.album-grid li:nth-child(3) { --from: oklch(0.72 0.12 30); --to: oklch(0.42 0.1 300); }
.album-grid li:nth-child(4) { --from: oklch(0.78 0.1 50); --to: oklch(0.55 0.14 25); }
.album-grid li:nth-child(5) { --from: oklch(0.9 0.08 90); --to: oklch(0.7 0.13 65); }
.album-grid li:nth-child(6) { --from: oklch(0.55 0.1 260); --to: oklch(0.3 0.08 270); }
.album-grid li:nth-child(7) { --from: oklch(0.82 0.1 140); --to: oklch(0.52 0.12 160); }
.album-grid li:nth-child(8) { --from: oklch(0.88 0.05 220); --to: oklch(0.62 0.1 200); }
.album-grid li:nth-child(9) { --from: oklch(0.45 0.1 280); --to: oklch(0.22 0.05 260); }
```
::

The copy in the preview keeps the item's look even outside its list: the element writes each node's computed style onto the copy, removes ids and form names, and makes it inert. A press on the item shrinks it while the finger rests (`:active` with `--press-scale` over 500 ms, in the demo's CSS), and the preview takes over from there.

### Table rows, from the keyboard

Rows are targets too. Focus a row and press Shift+F10 or the Menu key: the menu opens under the row, on its first item, without animation. Escape closes it and puts focus back on the row.

::demo{title="Inbox" height="440" align="start" scheme="dark"}
```html
<table class="inbox">
  <caption>Inbox</caption>
  <thead>
    <tr><th scope="col">From</th><th scope="col">Subject</th><th scope="col">Received</th></tr>
  </thead>
  <tbody id="inbox">
    <tr tabindex="0"><td>Ines Duarte</td><td>Venue shortlist for the offsite</td><td>9:41</td></tr>
    <tr tabindex="0"><td>Marco Silva</td><td>Q4 budget, second pass</td><td>8:15</td></tr>
    <tr tabindex="0"><td>Design team</td><td>Menu motion review notes</td><td>Yesterday</td></tr>
    <tr tabindex="0"><td>Ana Costa</td><td>Contract for signature</td><td>Mon</td></tr>
  </tbody>
</table>

<context-menu id="inbox-menu" for="inbox" popover>
  <button type="button" value="reply"><span>Reply</span></button>
  <button type="button" value="forward"><span>Forward</span></button>
  <button type="button" role="menuitemcheckbox" aria-checked="false" value="unread"><span>Mark as unread</span></button>
  <hr>
  <button type="button" value="archive"><span>Archive</span></button>
</context-menu>
```
```css
.inbox {
  inline-size: min(100%, 36rem);
  margin: 0 auto;
  border-collapse: separate;
  border-spacing: 0;
  font-size: var(--text-control);
}

.inbox caption { padding-block-end: var(--space-2); font-weight: var(--weight-semibold); text-align: start; }
.inbox th { padding: var(--space-2) var(--space-3); color: var(--color-text-secondary); font-size: var(--text-caption); font-weight: var(--weight-medium); text-align: start; }
.inbox td { padding: var(--space-3); border-block-start: 1px solid var(--color-border-separator); }
.inbox td:last-child, .inbox th:last-child { color: var(--color-text-secondary); text-align: end; white-space: nowrap; }
.inbox tbody tr { cursor: default; }
.inbox tbody tr:focus-visible { outline: 2px solid var(--color-border-focus); outline-offset: -2px; }

@media (hover: hover) {
  .inbox tbody tr:hover { background: var(--color-bg-hover); }
}
```
::

### Right to left

In right-to-left pages the menu opens to the left of the pointer, flips to the right near the edge, and arrow keys follow the reading direction into submenus.

::demo{title="Hebrew" height="360" align="start" dir="rtl"}
```html
<ul id="docs-he" class="he-list" aria-label="מסמכים">
  <li tabindex="0">תוכנית השקה.pdf</li>
  <li tabindex="0">תקציב 2027.xlsx</li>
  <li tabindex="0">סיכום פגישה.md</li>
</ul>

<context-menu for="docs-he" popover>
  <button type="button" value="open"><span>פתיחה</span></button>
  <button type="button" value="rename"><span>שינוי שם</span></button>
  <button type="button" value="copy"><span>שכפול</span></button>
  <hr>
  <button type="button" value="delete" data-tone="danger"><span>העברה לאשפה</span></button>
</context-menu>
```
```css
.he-list { display: grid; gap: 2px; inline-size: min(100%, 24rem); margin: 0 auto; padding: var(--space-1); list-style: none; border-radius: var(--radius-xl); background: var(--color-bg-surface); box-shadow: var(--shadow-border); }
.he-list li { padding: var(--space-3); border-radius: var(--radius-lg); cursor: default; user-select: none; }
.he-list li:focus-visible { outline: 2px solid var(--color-border-focus); outline-offset: -2px; }
```
::

### In a framework

The element is plain HTML, so it works the same in any framework. Listen for `select` and read the target from it; keep your own data on the item, for example in a `data-id`.

```vue [FileList.vue]
<script setup lang="ts">
const props = defineProps<{ files: { id: string; name: string }[] }>()
const emit = defineEmits<{ action: [action: string, id: string] }>()

function onSelect(event: CustomEvent<{ value: string; target: HTMLElement | null }>) {
  const id = event.detail.target?.dataset.id
  if (id) emit('action', event.detail.value, id)
}
</script>

<template>
  <ul id="files">
    <li v-for="file in props.files" :key="file.id" :data-id="file.id" tabindex="0">{{ file.name }}</li>
  </ul>
  <context-menu for="files" popover @select="onSelect">
    <button type="button" value="rename"><span>Rename</span></button>
    <button type="button" value="delete" data-tone="danger"><span>Delete</span></button>
  </context-menu>
</template>
```

A list re-rendered by the framework keeps working: the element finds the region and the target when the event happens, not ahead of time.

## API

::api{tag="context-menu"}
::

`select` fires on the menu that holds the item, bubbles, and is cancelable. For an item of a submenu it fires on the submenu. The context menu is still open then, so read its `target` property there, or listen on the document for both. Canceling keeps the menu open and the item unchanged.

To open the menu from your own code, set `target`, then call `showPopover({ source })` with the element it belongs to. It opens anchored under the source, like a dropdown menu.

## Styling

The element sets states, ARIA and variables; the skin (or your CSS) draws everything.

| State | When |
| --- | --- |
| `:state(open)` | The menu is showing. |
| `:state(starting)` | The first frame after it opens: the style it enters from. |
| `:state(ending)` | It is closing and its exit animation runs. The element keeps it rendered, and in place, until that ends. |
| `:state(instant)` | Opened or closed from the keyboard, or moved by a second right-click: skip the transitions. |
| `:state(pointer)` | Opened at the pointer by a right-click. |
| `:state(preview)` | Opened by a long press with the preview showing. Style the dimmed page with `context-menu:state(preview)::backdrop`. |
| `:state(pressing)` | A finger or pen rests on the region, from the press until just after it lifts. The element turns off text selection and the iOS callout on the region meanwhile. |
| `:state(side-top)`, `side-bottom`, `side-left`, `side-right` | Where the menu went from the pointer, the focused item or the preview, after flipping. |
| `:state(align-start)`, `align-center`, `align-end` | How it lines up along that side. |

| Part hook | Meaning |
| --- | --- |
| `[data-part="preview"]` | The preview. It holds the copy of the target, fixed where the target is; it is `hidden` outside a preview. |
| `:focus` on an item | The highlighted item, whether the pointer, a sliding finger or the keyboard moved there. |
| `[aria-checked]`, `[aria-expanded]`, `[aria-disabled]`, `[data-tone]` | As in [`<dropdown-menu>`](/elements/dropdown-menu#styling). |

| Variable | Value |
| --- | --- |
| `--transform-origin` | The corner at the pointer, the point closest to the focused item, or the edge facing the preview: grow and shrink from it. |
| `--available-height` | The room the menu has; it scrolls beyond it. |
| `--pointer-x`, `--pointer-y` | Where the menu's corner sits, in viewport pixels, at the pointer and next to the preview. |
| `--preview-top`, `--preview-left`, `--preview-width`, `--preview-height` | The target's box when the menu opened, in viewport pixels: where the preview starts and ends. |
| `--preview-x`, `--preview-y`, `--preview-fit` | How far the preview moves, and how much it shrinks, to leave the menu room. |
| `--preview-radius` | The target's own corner radius, so the preview can start and end with it. |

| Skin token | Default | Override on any ancestor |
| --- | --- | --- |
| `--context-menu-padding` | `var(--space-1)` | `--context-menu-padding-override` |
| `--context-menu-radius` | `var(--popover-radius)` | `--context-menu-radius-override` |
| `--context-menu-min-inline-size` | `12rem` | `--context-menu-min-inline-size-override` |
| `--context-menu-max-inline-size` | `20rem` | `--context-menu-max-inline-size-override` |
| `--context-menu-background` | `var(--material-overlay)` | `--context-menu-background-override` |
| `--context-menu-backdrop-filter` | the material's blur | `--context-menu-backdrop-filter-override` |
| `--context-menu-shadow` | `var(--material-edge), var(--shadow-3), var(--shadow-border)` | `--context-menu-shadow-override` |
| `--context-menu-item-height` | `var(--control-height-sm)` (44px on touch) | `--context-menu-item-height-override` |
| `--context-menu-item-padding`, `--context-menu-item-padding-end` | `var(--space-2)`, `var(--space-3)` | `--context-menu-item-padding-override`, `--context-menu-item-padding-end-override` |
| `--context-menu-item-radius` | radius − padding | `--context-menu-item-radius-override` |
| `--context-menu-highlight`, `--context-menu-highlight-text` | `var(--color-accent-solid)`, `var(--color-text-on-accent)` | `--context-menu-highlight-override`, `--context-menu-highlight-text-override` |
| `--context-menu-mark-size` | `1rem` | `--context-menu-mark-size-override` |
| `--context-menu-icon-size`, `--context-menu-icon-color` | `1.125em`, `var(--color-text-secondary)` | `--context-menu-icon-size-override`, `--context-menu-icon-color-override` |
| `--context-menu-scrim`, `--context-menu-scrim-blur` | `var(--color-bg-overlay)`, `var(--blur-sm)` (`0px` with reduced transparency) | `--context-menu-scrim-override`, `--context-menu-scrim-blur-override` |
| `--context-menu-preview-radius` | `var(--radius-2xl)`, or the target's own radius when that is larger | `--context-menu-preview-radius-override` |
| `--context-menu-preview-background` | `var(--color-bg-surface)` | `--context-menu-preview-background-override` |
| `--context-menu-preview-shadow` | a short, close lift shadow | `--context-menu-preview-shadow-override` |
| `--context-menu-preview-lift` | `1.03` | `--context-menu-preview-lift-override` |
| `--context-menu-forced-border`, `--context-menu-forced-highlight` | `1px solid CanvasText`, `Highlight` (forced colors only) | `--context-menu-forced-border-override`, `--context-menu-forced-highlight-override` |

A right-click menu comes and goes many times a day, so it appears from the pointer corner in 125 ms (`scale(0.95)` and opacity on `--ease-out`) and leaves in about 95 ms. A keyboard open never animates. With the preview, the page dims and blurs over 250 ms. The copy lifts to `--context-menu-preview-lift` on the default spring, and the menu's fill and items fade in beside it. Its corners round from the target's own to the preview radius, and its shadow stays short, so it doesn't smudge the menu 12px away. On close the copy settles back into the item in 250 ms. The host can't fade or scale while the preview shows, since the preview is its child and stays fixed to the viewport. The element enforces that, so a skin fades the menu's fill and items instead.

```css
/* A photo preview without the platter, keeping the photo's own corners. */
context-menu.album-menu {
  --context-menu-preview-background-override: transparent;
  --context-menu-preview-radius-override: 0px;
}

/* A darker scrim for busy backgrounds. */
.gallery context-menu {
  --context-menu-scrim-override: oklch(0 0 0 / 0.55);
  --context-menu-scrim-blur-override: var(--blur-md);
}
```

## Accessibility

::keyboard-map
---
keys:
  - keys: [Shift+F10, Menu]
    action: Inside the region, opens the menu under the focused item, on its first item. Opening from the keyboard doesn't animate.
  - keys: [ArrowDown, ArrowUp]
    action: Moves to the next or previous item, wrapping at the ends. Disabled items are included. After a right-click, the first press picks the first or last item.
  - keys: [Home, End]
    action: Moves to the first or last item.
  - keys: [A–Z]
    action: Moves to the next item whose label starts with the typed letters.
  - keys: [Enter, Space]
    action: Activates the item, toggles a checkbox item or checks a radio item, then closes the menu (unless data-keep-open). On an item with a submenu, opens it on its first item.
  - keys: [ArrowRight]
    action: Opens the submenu of the focused item. ArrowLeft in right-to-left pages.
  - keys: [ArrowLeft]
    action: In a submenu, closes it and returns to the item that opened it. ArrowRight in right-to-left pages.
  - keys: [Escape]
    action: Closes the current level and returns focus to the item that had it before the menu opened.
  - keys: [Tab, Shift+Tab]
    action: Closes every level and moves focus on.
---
::

- **The browser's own menu stays one step away.** Hold Shift while right-clicking to get it, as Firefox already allows. Text fields inside the region always get it, so paste, spelling and autofill keep working there.
- **Every path has a keyboard equivalent.** A right-click and a long press have Shift+F10 and the Menu key. Make the targets focusable (`tabindex="0"` on list items and rows), so keyboard users can reach the item they want to act on. Shift+F10 on the region itself opens the menu with no target.
- **Roles and names.** The menu has `role="menu"` and is named after its target ("Launch plan.pdf, menu"), unless you give it `aria-label`. Items get `role="menuitem"` when they have none, checkbox and radio items `aria-checked`, and items that open a submenu `aria-haspopup="menu"` and `aria-expanded`.
- **The preview is a picture.** The preview part is `aria-hidden` and the copy inside it is `inert`, so screen readers hear the menu, not the item twice.
- **Focus.** A right-click or a long press focuses the menu itself, so no item lights up until a key, the pointer or a sliding finger picks one. The keyboard opens on the first item. Closing returns focus to where it was, also in Safari.
- **Touch.** Items are at least 44px tall on touch screens. While a finger rests on the region, the element turns off the iOS callout and text selection for it, and swallows the click that would follow the long press. The preview and the menu stay clear of the notch and the home indicator.
- **The page underneath.** At the pointer and with the preview, scrolling the page or resizing the window closes the menu, as native context menus do. With the preview, a tap outside only dismisses: it doesn't also open what was under it.
- **Motion.** Keyboard opens and closes never animate. Under reduced motion the menu only fades, and the preview crossfades in place instead of lifting and moving.
- **Forced colors.** The menu and the preview keep a visible border, the highlight becomes the system highlight, and check marks, chevrons and disabled items stay visible.

Don't put the only way to do something in a context menu: people who never right-click or long-press won't find it. Offer the same actions in a visible place too, such as a "More actions" [dropdown menu](/elements/dropdown-menu) on each item. See the [ARIA Authoring Practices menu pattern](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/).

## Platform

::tiers{tag="context-menu"}
::

- **At the pointer** the menu is placed with insets and flipped with `@position-try` rules, without an anchor element. Without `position-try` the element measures and flips it itself.
- **The preview** is laid out by the element, so it works without anchor positioning. Keyboard opens anchor to the focused item. Without anchor positioning that menu is centered in the viewport.
- **Without `overlay`** (Firefox, Safari) the element keeps a closing menu rendered through `:state(ending)`, above the page, until its exit animation ends. The `::backdrop` leaves at once there, so the skin fades a scrim of the menu's own (`::before`) out instead.
- **Without `ToggleEvent.source` or implicit anchors**, the element names the anchor with an inline `anchor-name` and a document rule.
- **Submenus** need [`<dropdown-menu>`](/elements/dropdown-menu), and invoker commands (load `webui.dev/polyfills` where they are missing).

## Patterns

::card-grid
:pattern-card{name="context-menu-preview"}
:pattern-card{name="dropdown-menu"}
::
