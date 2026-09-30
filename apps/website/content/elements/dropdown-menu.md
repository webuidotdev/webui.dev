---
title: Dropdown menu
description: A menu of actions on a native popover, with arrow keys, typeahead, checkable items, submenus that forgive a diagonal pointer path, and focus that returns to its button.
tag: dropdown-menu
category: Overlays
wave: W2
status: experimental
apg: https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/
---

`<dropdown-menu>` turns a native popover into a menu. You write `popover` on it, point a button at it with `commandfor`, and fill it with `<button>`s; the browser opens it, dismisses it on Escape and outside presses, keeps a submenu's parent open and returns focus. The element adds what a menu needs on top: the ARIA roles, the keyboard map (arrow keys, Home and End, typing to jump, → and ← for submenus), check and radio items, a cancelable `select` event, submenus that open on hover and stay open while the pointer cuts across other items on its way, and anchoring to the button that opened it. Opening from the keyboard never animates.

::demo{title="File menu" height="520" align="start"}
```html
<header class="doc-bar">
  <div class="doc-menus">
    <button type="button" data-variant="ghost" data-size="sm" commandfor="file" command="toggle-popover">File</button>
    <button type="button" data-variant="ghost" data-size="sm" commandfor="view" command="toggle-popover">View</button>
  </div>
  <p class="doc-title">Quarterly report <span>Edited just now</span></p>
</header>

<dropdown-menu id="file" popover>
  <button type="button" aria-keyshortcuts="Meta+N"><span>New document</span><kbd aria-hidden="true">⌘N</kbd></button>
  <button type="button" aria-keyshortcuts="Meta+O"><span>Open…</span><kbd aria-hidden="true">⌘O</kbd></button>
  <button type="button" commandfor="recent" command="toggle-popover"><span>Open recent</span></button>
  <hr>
  <button type="button" aria-keyshortcuts="Meta+S" aria-disabled="true"><span>Save</span><kbd aria-hidden="true">⌘S</kbd></button>
  <button type="button" aria-keyshortcuts="Meta+Shift+S"><span>Save as…</span><kbd aria-hidden="true">⇧⌘S</kbd></button>
  <button type="button" commandfor="export" command="toggle-popover"><span>Export as</span></button>
  <hr>
  <button type="button" aria-keyshortcuts="Meta+P"><span>Print…</span><kbd aria-hidden="true">⌘P</kbd></button>
  <button type="button" data-tone="danger"><span>Move to trash</span></button>
</dropdown-menu>

<dropdown-menu id="recent" popover>
  <button type="button"><span>Board meeting notes</span></button>
  <button type="button"><span>Hiring plan 2027</span></button>
  <button type="button"><span>Launch checklist</span></button>
  <hr>
  <button type="button"><span>Clear recent</span></button>
</dropdown-menu>

<dropdown-menu id="export" popover>
  <button type="button" value="pdf"><span>PDF</span><small>.pdf</small></button>
  <button type="button" value="word"><span>Word</span><small>.docx</small></button>
  <button type="button" value="markdown"><span>Markdown</span><small>.md</small></button>
</dropdown-menu>

<dropdown-menu id="view" popover>
  <button type="button" role="menuitemcheckbox" aria-checked="true" data-keep-open><span>Ruler</span></button>
  <button type="button" role="menuitemcheckbox" aria-checked="false" data-keep-open><span>Outline</span></button>
  <button type="button" role="menuitemcheckbox" aria-checked="true" data-keep-open><span>Word count</span></button>
  <hr>
  <div role="group">
    <span>Zoom</span>
    <button type="button" role="menuitemradio" aria-checked="false" value="75"><span>75%</span></button>
    <button type="button" role="menuitemradio" aria-checked="true" value="100"><span>100%</span></button>
    <button type="button" role="menuitemradio" aria-checked="false" value="125"><span>125%</span></button>
  </div>
</dropdown-menu>
```
```css
.doc-bar {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  inline-size: min(100%, 40rem);
  margin-inline: auto;
  padding: var(--space-1) var(--space-4) var(--space-1) var(--space-1);
  border-radius: var(--radius-xl);
  background: var(--color-bg-surface);
  box-shadow: var(--shadow-border);
}

.doc-menus { display: flex; flex: none; gap: var(--space-1); }

.doc-title {
  min-inline-size: 0;
  margin: 0 0 0 auto;
  overflow: hidden;
  font-size: var(--text-control);
  font-weight: var(--weight-medium);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.doc-title span { margin-inline-start: var(--space-2); color: var(--color-text-secondary); font-weight: var(--weight-regular); }

/* On a phone the title keeps its name and lets the status go. */
@media (inline-size < 26rem) { .doc-title span { display: none; } }
```
::

## Anatomy

::anatomy{tag="dropdown-menu"}
```html
<!-- The button opens it and is the anchor -->
<button type="button" commandfor="file-menu" command="toggle-popover">File</button>

<!-- The host is the menu and the popover -->
<dropdown-menu id="file-menu" popover>
  <!-- item: a label, then a shortcut -->
  <button type="button" aria-keyshortcuts="Meta+N"><span>New file</span><kbd aria-hidden="true">⌘N</kbd></button>
  <button type="button" role="menuitemcheckbox" aria-checked="true"><span>Ruler</span></button>
  <hr>                                                            <!-- separator -->
  <div role="group">                                              <!-- group -->
    <span>Sort by</span>                                          <!-- names the group -->
    <button type="button" role="menuitemradio" aria-checked="true"><span>Name</span></button>
    <button type="button" role="menuitemradio"><span>Date</span></button>
  </div>
  <button type="button" commandfor="share-menu" command="toggle-popover"><span>Share</span></button>
</dropdown-menu>

<!-- A submenu: another menu, opened by an item -->
<dropdown-menu id="share-menu" popover>…</dropdown-menu>
```
::

- **The host is the menu.** It has `role="menu"`, sits in the top layer, anchored to whatever opened it, and draws the surface. `popover` (auto) is what you want: light dismiss, Escape, and a submenu that keeps its parent open. Without the attribute the element adds it and warns in development.
- **Items are its children**, and the children of its groups: `<button>`s (they get `role="menuitem"`) or elements with `role="menuitem"`, `menuitemcheckbox` or `menuitemradio`. Give every button `type="button"`, the trigger included: inside a `<form>` a button without it submits the form. Wrap the label in a `<span>` so a long one ends with an ellipsis; an `<svg>` before it is an icon, a `<kbd>` or `<small>` after it sits at the end.
- **Groups** are `role="group"`, named by `aria-label` or by their first child that isn't an item, which the element links with `aria-labelledby`. Radio items are exclusive within their group. `<hr>` separates groups.
- **Submenus** are other `<dropdown-menu>`s opened by an item with `commandfor`. They can live anywhere in the document.

## Examples

### Check and radio items

`menuitemcheckbox` items toggle `aria-checked`, and `menuitemradio` items check one item in their group. Put `data-keep-open` on an item, a group or the menu to keep the menu open after a choice, so people can set several at once. The skin draws the marks in a column of their own, so every label lines up.

::demo{title="Board view" height="460" align="start"}
```html
<div class="board-bar">
  <h2>Sprint 42</h2>
  <button type="button" data-size="sm" commandfor="board-view" command="toggle-popover">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg>
    <span>Display</span>
  </button>
</div>

<dropdown-menu id="board-view" popover placement="block-end span-inline-start">
  <div role="group" data-keep-open>
    <span>Show on cards</span>
    <button type="button" role="menuitemcheckbox" aria-checked="true" value="assignee"><span>Assignee</span></button>
    <button type="button" role="menuitemcheckbox" aria-checked="true" value="estimate"><span>Estimate</span></button>
    <button type="button" role="menuitemcheckbox" aria-checked="false" value="labels"><span>Labels</span></button>
    <button type="button" role="menuitemcheckbox" aria-checked="false" value="due"><span>Due date</span></button>
  </div>
  <hr>
  <div role="group">
    <span>Group by</span>
    <button type="button" role="menuitemradio" aria-checked="true" value="status"><span>Status</span></button>
    <button type="button" role="menuitemradio" aria-checked="false" value="assignee"><span>Assignee</span></button>
    <button type="button" role="menuitemradio" aria-checked="false" value="priority"><span>Priority</span></button>
  </div>
</dropdown-menu>

<p class="board-status" aria-live="polite">Grouped by status</p>
```
```css
.board-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  inline-size: min(100%, 30rem);
  margin-inline: auto;
}

.board-bar h2 { margin: 0; font-size: var(--text-heading); }

.board-status {
  inline-size: min(100%, 30rem);
  margin: var(--space-3) auto 0;
  color: var(--color-text-secondary);
  font-size: var(--text-caption);
}
```
```js
const status = document.querySelector('.board-status')
document.getElementById('board-view').addEventListener('select', (event) => {
  const { item, checked } = event.detail
  const label = item.textContent.trim()
  status.textContent = item.role === 'menuitemradio'
    ? `Grouped by ${label.toLowerCase()}`
    : `${label} ${checked ? 'shown' : 'hidden'} on cards`
})
```
::

### Submenus

An item that points at another menu opens it: → or Enter from the keyboard, or a short rest of the pointer. The parent stays open, ← or Escape closes one level, and a choice anywhere closes them all. On its way to a submenu the pointer can cut diagonally across other items: the element keeps the submenu open while the pointer stays inside the triangle between it and the submenu. The item leading to an open submenu keeps a quiet fill, and a submenu with no room on its side opens on the other.

::demo{title="Row actions" height="420" align="start"}
```html
<ul class="files" aria-label="Files">
  <li>
    <span class="file-name">Invoice 1042.pdf</span>
    <span class="file-size">184 KB</span>
    <button type="button" data-variant="ghost" data-size="sm" data-icon-only aria-label="Actions for Invoice 1042.pdf" commandfor="row-actions" command="toggle-popover">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>
    </button>
  </li>
  <li>
    <span class="file-name">Contract draft.docx</span>
    <span class="file-size">62 KB</span>
    <button type="button" data-variant="ghost" data-size="sm" data-icon-only aria-label="Actions for Contract draft.docx" commandfor="row-actions" command="toggle-popover">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>
    </button>
  </li>
</ul>

<dropdown-menu id="row-actions" class="with-icons" popover placement="block-end span-inline-start">
  <button type="button">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/></svg>
    <span>Download</span>
  </button>
  <button type="button">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 8h11v12H8zM5 16V4h11"/></svg>
    <span>Duplicate</span>
  </button>
  <button type="button" commandfor="move-to" command="toggle-popover">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>
    <span>Move to</span>
  </button>
  <button type="button" commandfor="label-as" command="toggle-popover">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1"/></svg>
    <span>Label as</span>
  </button>
  <hr>
  <button type="button" data-tone="danger">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>
    <span>Delete</span>
  </button>
</dropdown-menu>

<dropdown-menu id="move-to" popover>
  <button type="button"><span>Invoices</span></button>
  <button type="button"><span>Contracts</span></button>
  <button type="button" commandfor="archive-years" command="toggle-popover"><span>Archive</span></button>
</dropdown-menu>

<dropdown-menu id="archive-years" popover>
  <button type="button"><span>2026</span></button>
  <button type="button"><span>2025</span></button>
  <button type="button"><span>2024</span></button>
</dropdown-menu>

<dropdown-menu id="label-as" popover>
  <button type="button" role="menuitemcheckbox" aria-checked="true" data-keep-open><span>Finance</span></button>
  <button type="button" role="menuitemcheckbox" aria-checked="false" data-keep-open><span>Legal</span></button>
  <button type="button" role="menuitemcheckbox" aria-checked="false" data-keep-open><span>Urgent</span></button>
</dropdown-menu>
```
```css
.files {
  inline-size: min(100%, 28rem);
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
  padding-inline: var(--space-3) var(--space-1);
  min-block-size: var(--control-height-lg);
}

.files li + li { border-block-start: 1px solid var(--color-border-separator); }

.file-name { flex: 1; font-size: var(--text-control); font-weight: var(--weight-medium); }

.file-size { color: var(--color-text-secondary); font-size: var(--text-caption); font-variant-numeric: tabular-nums; }

.files svg { fill: currentColor; }

.with-icons svg {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.75;
  stroke-linecap: round;
  stroke-linejoin: round;
}
```
::

### Split button

A primary action with its alternatives in a menu next to it. The menu's radio items pick which action the main button runs; the `select` event updates its label. See the [split button pattern](/patterns/split-button).

::demo{title="Merge" height="320" align="start"}
```html
<div class="button-group merge" role="group" aria-label="Merge">
  <button type="button" data-variant="solid" class="merge-run">Squash and merge</button>
  <button type="button" data-variant="solid" data-icon-only aria-label="Merge options" commandfor="merge-options" command="toggle-popover">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
  </button>
</div>

<dropdown-menu id="merge-options" popover placement="block-end span-inline-start">
  <button type="button" role="menuitemradio" aria-checked="false" value="Create a merge commit"><span>Create a merge commit</span></button>
  <button type="button" role="menuitemradio" aria-checked="true" value="Squash and merge"><span>Squash and merge</span></button>
  <button type="button" role="menuitemradio" aria-checked="false" value="Rebase and merge"><span>Rebase and merge</span></button>
</dropdown-menu>
```
```css
.merge { display: flex; inline-size: fit-content; margin-inline: auto; }
.merge-run { min-inline-size: 11rem; }
```
```js
const run = document.querySelector('.merge-run')
document.getElementById('merge-options').addEventListener('select', (event) => {
  run.textContent = event.detail.value
})
```
::

### Speed dial on touch

A floating action button that opens its actions above it, each a label and a round icon, rising one after another. The menu is the same element with its surface taken away: the skin tokens accept `transparent` and `none`, including the forced-colors border (`none`) and highlight (`transparent`). Taps open it, and focus lands on the menu so no item lights up; the keyboard still gets the full map. This demo is the [FAB menu pattern](/patterns/fab-menu), which you can add with `npx webui.dev add fab-menu`.

::demo{pattern="fab-menu" device="phone" padding="0"}
::

### Morphing menu

With `morph`, a pointer open grows the menu out of its button with a view transition, and closing from the button shrinks it back. Keyboard opens stay instant, and under reduced motion the menu opens with its regular fade. The menu and its button carry the `dropdown-menu-morph` view transition class while it runs, so the skin's morph rules leave every other named element on the page alone, and the overlay lets the pointer through to the menu.

::demo{title="New" height="340" align="start"}
```html
<button type="button" class="new-button" commandfor="new-menu" command="toggle-popover">
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
  <span>New</span>
</button>

<dropdown-menu id="new-menu" popover morph placement="block-end span-inline-end" offset="8px">
  <button type="button" aria-keyshortcuts="Alt+N"><span>Page</span><kbd aria-hidden="true">⌥N</kbd></button>
  <button type="button"><span>Database</span></button>
  <button type="button"><span>Whiteboard</span></button>
  <hr>
  <button type="button"><span>Import…</span></button>
</dropdown-menu>
```
```css
.new-button {
  display: flex;
  margin-inline: auto;
  padding-inline: calc(var(--space-4) - 2px) var(--space-4);
  border-radius: var(--radius-full);
}
```
::

### Dark

The menu is made of the overlay material, so it reads as a raised surface on light and dark pages alike, and its highlight keeps its contrast in both.

::demo{title="Account" scheme="dark" height="380" align="start"}
```html
<div class="account-bar">
  <button type="button" data-variant="ghost" class="account" commandfor="account" command="toggle-popover">
    <span class="avatar" aria-hidden="true">AL</span>
    <span>Ada Lovelace</span>
  </button>
</div>

<dropdown-menu id="account" popover placement="block-end span-inline-start">
  <span data-part="label">ada@analytical.engine</span>
  <button type="button"><span>Profile</span></button>
  <button type="button" aria-keyshortcuts="Meta+Comma"><span>Settings</span><kbd aria-hidden="true">⌘,</kbd></button>
  <button type="button"><span>Billing</span><small>Pro</small></button>
  <hr>
  <button type="button"><span>Sign out</span></button>
</dropdown-menu>
```
```css
.account-bar { display: flex; justify-content: flex-end; inline-size: min(100%, 30rem); margin-inline: auto; }
.account { gap: var(--space-2); padding-inline: var(--space-1) var(--space-3); border-radius: var(--radius-full); }
.account .avatar { --avatar-size: 1.75rem; font-size: var(--text-caption); }
```
::

### In frameworks

The element is plain HTML: frameworks listen to `select` like any event.

```vue [Vue]
<button type="button" commandfor="sort" command="toggle-popover">Sort</button>
<dropdown-menu id="sort" popover @select="sort = $event.detail.value">
  <button v-for="option in options" :key="option" type="button" role="menuitemradio"
          :aria-checked="String(sort === option)" :value="option">{{ option }}</button>
</dropdown-menu>
```

```tsx [React 19]
<button type="button" commandFor="sort" command="toggle-popover">Sort</button>
<dropdown-menu id="sort" popover="" onselect={(event) => setSort(event.detail.value)}>
  {options.map((option) => (
    <button key={option} type="button" role="menuitemradio" aria-checked={sort === option} value={option}>{option}</button>
  ))}
</dropdown-menu>
```

## API

::api{tag="dropdown-menu"}
::

The popover API is the element's own: `showPopover({ source })`, `hidePopover()` and `togglePopover()`, the `beforetoggle` and `toggle` events, and the `toggle-popover`, `show-popover` and `hide-popover` commands.

::props-table{name="select detail" caption="What the select event carries"}
---
rows:
  - name: item
    type: HTMLElement
    description: The item that was activated.
  - name: value
    type: string
    description: The item's `value` attribute, else its `data-value`, else its label (without shortcuts).
  - name: checked
    type: boolean | undefined
    description: The new state of a checkbox or radio item; absent for other items.
---
::

Cancel `select` to keep the menu open and the item unchanged. The event fires on the menu that holds the item, so listen on a submenu for its own items, or on the document for all of them. Canceling doesn't stop the item's own command or link: call `preventDefault()` on its `click` for that.

## Styling

The element sets states, ARIA and variables; the skin (or your CSS) draws everything.

| State | When |
| --- | --- |
| `:state(open)` | The menu is showing. |
| `:state(starting)` | The first frame after it opens: the style it enters from. |
| `:state(ending)` | It is closing and its exit animation runs. The element keeps it rendered, and in place, until that ends. |
| `:state(instant)` | Opened or closed from the keyboard, by a morph, or already open when the element loaded: skip the transitions. |
| `:state(submenu)` | Opened from an item of another menu. |
| `:state(side-top)`, `side-right`, `side-bottom`, `side-left` | The side of the opener it ended up on, after flipping. |
| `:state(align-start)`, `align-center`, `align-end` | How it lines up with the opener along that side. |

| Item hook | Meaning |
| --- | --- |
| `:focus` | The highlighted item, whether the pointer or the keyboard moved there. |
| `:active` | The pressed item. On touch it is the only highlight, since a tap doesn't move focus. |
| `[aria-checked="true"]`, `[aria-checked="mixed"]` | A checked checkbox or radio item. |
| `[aria-expanded="true"]` | The item whose submenu is open. |
| `[aria-haspopup="menu"]` | An item that opens a submenu (the skin adds a chevron). |
| `[aria-disabled="true"]` | Disabled: focusable, but it does nothing. |
| `[data-tone]` | The item's color family, for example `danger`. |

| Variable | Value |
| --- | --- |
| `--transform-origin` | The point of the menu closest to its opener's center: grow and shrink from it. |
| `--anchor-width` | The opener's width. A root menu is never narrower than its button. |
| `--available-height` | The room between the menu's anchored edge and the viewport edge; the menu scrolls beyond it. |

| Skin token | Default | Override on any ancestor |
| --- | --- | --- |
| `--dropdown-menu-padding` | `var(--space-1)` | `--dropdown-menu-padding-override` |
| `--dropdown-menu-radius` | `var(--popover-radius)` | `--dropdown-menu-radius-override` |
| `--dropdown-menu-min-inline-size` | `11rem` | `--dropdown-menu-min-inline-size-override` |
| `--dropdown-menu-max-inline-size` | `20rem` | `--dropdown-menu-max-inline-size-override` |
| `--dropdown-menu-background` | `var(--material-overlay)` | `--dropdown-menu-background-override` |
| `--dropdown-menu-backdrop-filter` | the material's blur | `--dropdown-menu-backdrop-filter-override` |
| `--dropdown-menu-shadow` | `var(--material-edge), var(--shadow-3), var(--shadow-border)` | `--dropdown-menu-shadow-override` |
| `--dropdown-menu-item-height` | `var(--control-height-sm)` (44px on touch) | `--dropdown-menu-item-height-override` |
| `--dropdown-menu-item-padding` | `var(--space-2)` | `--dropdown-menu-item-padding-override` |
| `--dropdown-menu-item-radius` | radius − padding | `--dropdown-menu-item-radius-override` |
| `--dropdown-menu-highlight` | `var(--color-accent-solid)` | `--dropdown-menu-highlight-override` |
| `--dropdown-menu-highlight-text` | `var(--color-text-on-accent)` | `--dropdown-menu-highlight-text-override` |
| `--dropdown-menu-mark-size` | `1rem` | `--dropdown-menu-mark-size-override` |
| `--dropdown-menu-item-padding-end` | `var(--space-3)` | `--dropdown-menu-item-padding-end-override` |
| `--dropdown-menu-icon-size` | `1.125em` | `--dropdown-menu-icon-size-override` |
| `--dropdown-menu-icon-color` | `var(--color-text-secondary)` | `--dropdown-menu-icon-color-override` |
| `--dropdown-menu-forced-border` | `1px solid CanvasText` (forced colors only; `none` removes it) | `--dropdown-menu-forced-border-override` |
| `--dropdown-menu-forced-highlight` | `Highlight` (forced colors only) | `--dropdown-menu-forced-highlight-override` |

The menu enters from `scale(0.95)` and transparent over 200 ms on `--ease-out`, growing out of `--transform-origin`, and leaves in 150 ms. Submenus, opened by hover many times over, only fade, in 125 ms. The highlight changes at once. To change the look for one menu, set token overrides on it:

```css
/* A quiet highlight, as in a sidebar's menus. */
#sidebar-menu {
  --dropdown-menu-highlight-override: var(--color-bg-active);
  --dropdown-menu-highlight-text-override: var(--color-text-primary);
}

/* Drop in from the button instead of scaling. */
@media (prefers-reduced-motion: no-preference) {
  dropdown-menu:not(:state(submenu)) {
    transition-property: opacity, translate, display, overlay;
  }

  dropdown-menu:state(side-bottom):is(:state(starting), :state(ending)):not(:state(instant)) {
    scale: none;
    translate: 0 -4px;
  }
}
```

## Accessibility

::keyboard-map
---
keys:
  - keys: [Enter, Space, ArrowDown]
    action: On the button, opens the menu with focus on the first item. Opening from the keyboard doesn't animate.
  - keys: [ArrowUp]
    action: On the button, opens the menu with focus on the last item.
  - keys: [ArrowDown, ArrowUp]
    action: Moves to the next or previous item, wrapping at the ends. Disabled items are included.
  - keys: [Home, End]
    action: Moves to the first or last item.
  - keys: [A–Z]
    action: Moves to the next item whose label starts with the typed letters. Typing the same letter again cycles through the items that start with it.
  - keys: [Enter, Space]
    action: Activates the item, toggles a checkbox item or checks a radio item, then closes every level (unless data-keep-open). On an item with a submenu, opens it on its first item.
  - keys: [ArrowRight]
    action: Opens the submenu of the focused item, on its first item. ArrowLeft in right-to-left pages.
  - keys: [ArrowLeft]
    action: Closes the submenu and returns to the item that opened it. ArrowRight in right-to-left pages.
  - keys: [Escape]
    action: Closes the current level and returns focus to the item or button that opened it.
  - keys: [Tab, Shift+Tab]
    action: Closes every level and moves focus on from the menu.
---
::

- **Roles and states.** The menu has `role="menu"` and is named after its button. Items get `role="menuitem"` when they have none, and checkbox and radio items `aria-checked`. Buttons and items that open a menu get `aria-haspopup="menu"` and an `aria-expanded` kept in sync.
- **Disabled items** use `aria-disabled="true"`: they stay focusable, so people can discover what exists and why it's unavailable, but activating them does nothing. A focused disabled item shows a quiet fill with an outline, and a pressed one doesn't light up. A natively `disabled` button is skipped.
- **Shortcuts.** Put the key combination in `aria-keyshortcuts` and hide the visual `<kbd>` with `aria-hidden="true"`, so screen readers announce it once. Shortcuts keep their left-to-right key order in right-to-left pages. `webui.dev/hotkeys` runs the item when the shortcut is pressed anywhere on the page.
- **Focus.** A pointer open focuses the menu itself, so screen readers are inside it and no item lights up until a key or the pointer picks one. Closing returns focus to the button, also in Safari, which doesn't focus buttons on click.
- **Pointer.** Hover moves focus, so the keyboard continues from wherever the pointer left off. Only keys scroll a long menu, never the pointer. Submenus open after 100 ms of rest and forgive a diagonal path; clicking an item whose submenu is open keeps it open. On touch screens items are at least 44px tall.
- **Motion.** Keyboard opens and closes never animate. Under reduced motion menus only fade, and `morph` falls back to the fade.
- **Forced colors.** The menu keeps a visible border (a surfaceless menu can drop it and the row highlight with the `--dropdown-menu-forced-*` tokens), the highlight becomes the system highlight, and check and radio marks, chevrons and disabled items stay visible.

For panels you tab through, such as forms or rich cards, use `<pop-over>` instead: a menu is for actions and choices. See the [ARIA Authoring Practices menu button pattern](https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/).

## Platform

::tiers{tag="dropdown-menu"}
::

- **Without anchor positioning** the menu is centered in the viewport.
- **Without `overlay`** (Firefox, Safari) the element keeps a closing menu rendered through `:state(ending)`, above the page, until its exit animation ends.
- **Without invoker commands** load `webui.dev/polyfills`; the element also works with `popovertarget` and `showPopover({ source })`.
- **Without view transitions** `morph` falls back to the regular enter and exit.
- **Stagger** in the speed dial uses `sibling-index()`; elsewhere the actions rise together.

## Patterns

::card-grid
:pattern-card{name="dropdown-menu"}
:pattern-card{name="split-button"}
:pattern-card{name="fab-menu"}
::
