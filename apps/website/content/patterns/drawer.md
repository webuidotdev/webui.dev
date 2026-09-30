---
title: Drawer
description: Navigation that slides in from the start edge and closes when you swipe it back.
---

On a phone, the app's navigation waits off screen. The menu button slides it in from the start edge; swipe it back, tap the dimmed page or press Escape to close it. Following a link closes it too.

::demo{pattern="drawer" device="phone" align="start"}
::

## Built from

- A native [`<dialog>`](https://developer.mozilla.org/docs/Web/HTML/Element/dialog) opened with `command="show-modal"` and closed with `closedby="any"`.
- [`<sheet-view>`](/elements/sheet-view) with `side="start"` and `detents="content"`: a sheet that moves along the inline axis and is exactly as wide as the panel. In right-to-left pages it comes from the right.
- A `<nav>` panel with lists of links; `aria-current="page"` marks where you are.
- An optional script that closes the drawer when a link is followed.

## The code

The HTML, CSS and JavaScript are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add drawer
```

The script is only needed where following a link doesn't load a new page, such as in-page anchors or a client-side router. Clicks with a modifier key, middle clicks and links that open a new tab leave the drawer as it is:

```html
<script type="module" src="/ui/drawer/drawer.js"></script>
```

## Variants

- **From the other edge.** `side="end"` slides it in from the right (the left in right-to-left pages); the skin rounds the inner edge either way.
- **Wider.** Set `--sheet-drawer-width-override` on the dialog, for example `min(24rem, 100vw - 3rem)`. Keep a strip of the page visible, so it is clear the drawer sits on top.
- **A sidebar on wide screens.** Show the same links in the page from 64rem and hide the menu button there; the drawer is for narrow screens only.

## Accessibility

- The dialog is named "Navigation" and holds a `<nav>`, so the links are announced as the site's navigation. The second list is named by its "Labels" heading.
- The menu button and the close button have text names ("Open navigation", "Close navigation").
- Opening moves focus into the drawer; closing returns it to the menu button. Escape closes it from anywhere inside.
- The current page is marked with `aria-current="page"`, shown by weight and color, not color alone.
- Links are at least 48px tall on touch screens.

## Motion

- The drawer slides in over 500 ms on `--ease-drawer` and back out in 375 ms, and the page dims with it, following the finger during a swipe.
- Under reduced motion it appears and disappears at once.

## Platform

::tiers{pattern="drawer"}
::

## Learned from

Navigation drawers are a Material Design convention; the swipe-back and the inner-edge radius follow iOS sidebars.
