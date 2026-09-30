---
title: Paged tabs
description: A full-screen feed whose sections are pages you swipe between on phones, with a scrolling tab strip that follows the page.
---

A feed split into sections that you swipe between, like the paged views of native apps. The tab strip follows the page you stop on, and every page is one tap away. In a wide window the same markup is ordinary tabs.

::demo{pattern="paged-tabs" device="phone" padding="0"}
::

## Built from

- [`<tab-group>`](/elements/tab-group) with `swipe`: the `[data-part=panels]` container becomes a horizontal scroll-snap pager. The browser scrolls it, so swipes have real momentum and snapping, and the group selects the tab of the page it rests on.
- A media query list, `(pointer: coarse), (width < 40rem)`: pages on touch screens and in narrow windows, ordinary tabs with a panel transition elsewhere.
- `hidden="until-found"`: pages you're not on keep their place in the row, render while the pager moves and are hidden from assistive technology at rest. Find-in-page still reaches them.
- A flex column the height of the screen: each page scrolls on its own, so a long page never makes its neighbors taller.

## The code

The HTML and CSS are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add paged-tabs
```

Use plain `swipe` for touch screens only, or `swipe="always"` to page with a trackpad on the desktop too.

## Variants

- **Under an app bar.** Put the group inside your app shell's main area instead of the whole screen: give it `block-size: 100%` instead of `100dvh`.
- **Segmented header.** For two or three sections, use `data-variant="segmented"` on the tab list and center it in the bar.
- **Remember the section.** Add `sync="hash"` and give each tab a `data-value`, so a reload or a shared link opens the same page.

## Accessibility

- It is still a tab list: arrow keys move between sections, and only the selected tab is in the tab order. Swiping is never the only way: every page is one tap away on its tab (WCAG 2.5.7).
- Tabs are at least 44px tall on touch screens. The strip scrolls sideways when the labels don't fit, fades at its edges, and keeps the selected tab in view.
- Pages you're not on can't take focus and aren't read out. They only render while the pager moves.
- A page resize or a rotation never changes the section: only a swipe, a wheel or a tap does.
- The fades go away with more contrast and in forced colors.

## Motion

- The pages move with native scrolling and snap one at a time (`scroll-snap-stop: always`), so a fast flick never skips a section.
- Tapping a tab scrolls to its page smoothly; the keyboard jumps. Under reduced motion every change is instant.
- The underline follows once the pager rests, over 250 ms on `--ease-in-out`.

## Platform

::tiers{pattern="paged-tabs"}
::

Scroll snapping works everywhere. Where `hidden="until-found"` is missing (older Safari), pages you're not on stay laid out but hidden, so the pager keeps working; only find-in-page can't reach them.

## Learned from

The paged sections come from the page view controllers of native mobile apps and the swipeable tabs of news and store apps. The keyboard model is the WAI-ARIA Authoring Practices tabs pattern.
