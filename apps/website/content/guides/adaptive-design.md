---
title: Adaptive design
description: One page for mouse, touch, pen, keyboard and screen readers, on phones, tablets and desktops. What the design system and elements adapt for you.
order: 2
---

Responsive design changes the layout with the width of the screen. Adaptive design also changes the interaction: how big targets are, whether hover exists, where overlays appear and how the on-screen keyboard fits. webui.dev handles both, and most of it happens in CSS.

## Pointers, not screen sizes

A tablet with a trackpad and a laptop with a touchscreen break any rule based on width. The design system asks the pointer instead:

| Condition | What changes |
| --- | --- |
| `(pointer: coarse)` | Controls grow to 44px targets; inputs and menus use 16px text, so iOS doesn't zoom into them; the customizable select keeps the native picker. |
| `(pointer: fine)` | Controls are 40px tall with 14px text; the select gets the rich picker where the browser has one. |
| `(hover: hover)` | Hover colors appear. Without hover, taps never leave a sticky hover state. |
| `(hover: hover) and (pointer: fine)` | Hover motion, which a mouse can aim and a finger can't. |

::demo{title="Targets follow the pointer" device="phone" align="start"}
```html
<div data-layout="stack">
  <label>Search <input type="search" placeholder="Try it on a phone"></label>
  <div data-layout="cluster">
    <button type="button" data-variant="solid">Save</button>
    <button type="button">Cancel</button>
  </div>
  <label class="switch-row">Notifications <input type="checkbox" role="switch" checked></label>
</div>
```
::

The phone frame shows the width; open the demo in a new tab on a phone to see the 44px targets and 16px inputs.

## Small targets, large hit areas

When a control has to stay visually small, extend its hit area instead of its size. The `.hit-area` utility adds an invisible `::after` of 24px, and 44px on coarse pointers, without moving anything:

```html
<button type="button" class="hit-area" data-size="sm" data-icon-only data-variant="ghost" aria-label="Remove">…</button>
```

## Layouts that measure their container

The [layout primitives](/design-system/layouts) respond to the space they have, not to the screen: a sidebar stacks when its content would get too narrow, a switcher goes from a row to a column below a threshold, and a grid fits as many columns as the minimum width allows. The same component works in a sidebar and in the main column.

Media queries in the design system use the documented breakpoints only for page-level decisions:

| Name | Width |
| --- | --- |
| sm | 40rem (640px) |
| md | 48rem (768px) |
| lg | 64rem (1024px) |
| xl | 80rem (1280px) |
| 2xl | 96rem (1536px) |

They are rem-based, so they follow the reader's text size. Custom properties can't be used inside `@media`, so write the values directly.

## Overlays that change presentation

The platform gives one modal dialog; phones want a sheet. On screens narrower than 40rem, the classless base turns a modal `<dialog>` into a bottom sheet that slides along the edge it lives on, with safe-area padding. Wider screens get a centered dialog.

::demo{title="Dialog on a phone" device="phone"}
```html
<button type="button" commandfor="settings" command="show-modal" data-variant="solid">Open settings</button>
<dialog id="settings" closedby="any" aria-labelledby="settings-title">
  <form method="dialog" data-layout="stack">
    <h2 id="settings-title">Settings</h2>
    <label class="switch-row">Sync over mobile data <input type="checkbox" role="switch"></label>
    <label class="switch-row">Show previews <input type="checkbox" role="switch" checked></label>
    <button value="done" data-variant="solid">Done</button>
  </form>
</dialog>
```
::

Elements take this further. An anchored popover can become a sheet on phones with `adaptive="(width < 40rem)"`, and tabs can become swipeable pages. Each element page shows its adaptive behavior.

## Viewport units

- `100dvh` for app shells and sheets, which should follow the browser's toolbars as they move.
- `100svh` for heroes and full-height sections, which shouldn't jump while you scroll.
- `env(safe-area-inset-*)` on fixed bars, toasts and sheet panels, with `viewport-fit=cover` in the viewport meta.

## The on-screen keyboard

Where the VirtualKeyboard API exists, elements read the keyboard's size from it; elsewhere they measure `visualViewport`. The result is published as `--keyboard-inset`, so a bar pinned to the bottom can stay above the keyboard:

```css
.composer {
  position: fixed;
  inset-block-end: var(--keyboard-inset, 0px);
}
```

## Mobile details that matter

The classless base applies the small fixes that make a page feel native on a phone:

- `-webkit-tap-highlight-color: transparent`, always together with a visible `:active` state, so taps still give feedback;
- `touch-action: manipulation` on controls, so taps don't wait for a double-tap zoom;
- `overscroll-behavior: contain` on dialogs, popovers and code blocks, so scrolling inside them doesn't scroll the page behind;
- `text-size-adjust: none`, so text doesn't inflate when the phone turns sideways;
- 16px inputs on touch screens, never `maximum-scale=1`: people must always be able to zoom.

## Test on real devices

Emulators get layout right and interaction wrong. Before a release, try the page on an older phone, with the keyboard open, in landscape, and installed to the home screen. Each demo on this site has an **Open in a new tab** button for exactly that.
