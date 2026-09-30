---
title: Sidebar
description: App navigation beside the page that collapses to its icons with a button or ⌘B, remembers it, and becomes a drawer on narrow screens.
---

The app's navigation sits beside the page from 64rem. The button in the bar, or ⌘B (Ctrl+B on Windows and Linux), collapses it to a rail of icons and brings it back, and the next visit starts the way you left it. On a narrower screen the same navigation is a drawer that slides in from the start edge.

The preview below is narrower than 64rem, so it starts as the drawer: press the menu button. Open it in a new tab to see the sidebar beside the page and collapse it with ⌘B.

::demo{pattern="sidebar" height="560" padding="0" align="start"}
::

## Built from

- A CSS grid: the `<nav>` in the first column, the page in the second. `data-sidebar="collapsed"` on the layout narrows the column; `data-collapsible` and `data-variant` pick how.
- A native [`<dialog>`](https://developer.mozilla.org/docs/Web/HTML/Element/dialog) with [`<sheet-view side="start">`](/elements/sheet-view) for narrow screens, opened with `command="show-modal"`. The script moves the same `<nav>` into it below 64rem (with `moveBefore()` where the browser has it), so there is one navigation, never a copy.
- `aria-keyshortcuts="Meta+B"` on both buttons, for `webui.dev/hotkeys`; the script has its own listener for pages without it.
- A one-line inline script that restores the collapsed state before the first paint, and localStorage (inside `try`) to remember it.

## The code

The HTML, CSS and JavaScript are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add sidebar
```

Load the script after the markup, and start the hotkeys module once in your entry module if you use it:

```html
<script type="module" src="/ui/sidebar/sidebar.js"></script>
```

```js
import { init } from 'webui.dev/hotkeys'
init()
```

### The inline script and your CSP

The first child of the layout is a classic inline script, so a collapsed sidebar is collapsed from the first frame instead of shrinking after the page loads:

```html
<script>try { if (localStorage.getItem('sidebar') === 'collapsed') document.currentScript.parentElement.dataset.sidebar = 'collapsed' } catch {}</script>
```

A strict Content Security Policy allows it by the hash of its exact text. As shipped, that is:

```text
script-src 'self' 'sha256-FvMSW4qhB+rbnNtRI4mQ66azP/NB15Xgg1/tKirNW04='
```

Any change to the script, whitespace included, changes the hash. The starters compute theirs when they are built; compute this one again if you edit it. Without the script (or with it blocked) the sidebar still works: the module script applies a collapsed state when it runs, a moment later.

## Variants

- **Off the edge.** `data-collapsible="offcanvas"` on the layout collapses the sidebar out of view instead of to its icons; nothing in it can be reached until it comes back.
- **Floating.** `data-variant="floating"` detaches the sidebar from the edges: a rounded panel on the page's surface.
- **Widths.** Set `--sidebar-width` (16rem) and `--sidebar-rail` (3.5rem) on the layout. Keep the rail wide enough for a 40px target plus the padding.
- **Sections.** Group links under headings like "Teams"; in the rail the heading fades out and the color dots stay.

## Accessibility

- The collapse button is named "Sidebar" and carries `aria-expanded` and `aria-controls`: it is a disclosure for the navigation. In the rail the link labels are faded out, not removed, so every link keeps its name.
- `aria-current="page"` marks where you are, shown by a fill and the accent color, and by an outline in forced colors.
- On narrow screens the drawer is a modal dialog named "Navigation": focus moves in, Escape, a tap on the page or a swipe back closes it, and focus returns to the menu button. Following a link closes it too.
- ⌘B skips rich text fields, where it means bold, and steps aside for any shortcut handler that got to the key first.
- Changes made from the keyboard (Enter, Space or the shortcut) are instant.

## Motion

- The column narrows or widens in 250 ms on `--ease-in-out`, as something moving on screen; the labels fade in 150 ms on `--ease-out`.
- Nothing animates on load: transitions start only after the restored state has painted (`data-ready`).
- The drawer is the sheet-view skin's: 500 ms on `--ease-drawer`, following the finger during a swipe.
- From the keyboard, and under reduced motion, the sidebar changes at once.

## Platform

::tiers{pattern="sidebar"}
::

Without `moveBefore()` the navigation is moved with an ordinary insert, which resets its scroll position. Without invoker commands the menu button needs `webui.dev/polyfills`.

## Learned from

The collapsible, icon and floating variants, and ⌘B, follow the shadcn sidebar; the swipe-back drawer follows iPadOS sidebars.
