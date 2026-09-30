---
title: Sticky header
description: A bar that stays at the top of a scrolling screen, clear at the top and glass once content scrolls under it, while the large title moves into the bar.
---

A screen with a large title and a bar that stays at the top. At the top of the content the bar is clear and the title below it does the talking. As soon as content slides under the bar, the bar turns to glass with a hairline or a soft scroll edge, depending on the theme, and the title fades into it as the large one passes underneath.

::demo{pattern="sticky-header" device="phone" padding="0"}
::

## Built from

- [`<scroll-area>`](/elements/scroll-area): `:state(scrolled)` the moment content leaves the top, and the `--scroll` timeline for the title.
- `position: sticky` for the bar, which is the scroll area's first child.
- The glass material and the sticky-bar tokens: `--bar-border-width` (a hairline in the default and mono themes) and `--scroll-edge-size` (a fade in the glass theme).

## The code

The HTML and CSS are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add sticky-header
```

The bar reads the state directly, with no `:has()`:

```css
.sticky-header-screen:state(scrolled) > .sticky-header {
  background-color: var(--material-glass);
  border-block-end-color: var(--color-border-separator);
}
```

## Variants

- **Without a large title.** Drop the `<h1>` and keep the bar's title visible, for secondary screens. Move `aria-hidden` off the bar's title and make it the heading.
- **A search field under the title.** Put it after the large title; it scrolls under the bar with the content.
- **Inside a page.** The screen fills the viewport (`100dvh`); give it its own height to use it in a section, and drop `role="main"`.

## Accessibility

- The scroll area is the screen's `role="main"` landmark. The large title is the page's `<h1>` and names it. The bar's copy of it is `aria-hidden`, so it is read once.
- `scroll-padding-block-start` keeps any link that receives focus below the bar, never under it.
- The back link has visible text and a 44px target; the help button has an accessible name. Both use primary text: on glass, only primary text keeps 4.5:1 over whatever scrolls underneath.
- `data-fade="end"` keeps the top edge crisp, so the bar is never faded.

## Motion

- The bar's background, border and scroll edge change in 150 ms: a color change, not movement.
- The titles crossfade along the scroll position where scroll-driven animations exist, so they follow your finger exactly. In Firefox they crossfade once the content scrolls.
- Only opacity changes, so reduced motion keeps it as it is.

## Platform

::tiers{pattern="sticky-header"}
::

## Learned from

The clear bar that gains its material once content scrolls under it, and the large title that moves into the bar, follow the navigation bars of iOS.
