---
title: Lightbox
description: Photos that grow out of their thumbnails into a full-screen viewer. Swipe between them, drag down to close.
---

Press a thumbnail and the photo grows out of it into a dark, full-screen viewer, uncropping as it goes. Swipe or use the arrows to move between photos, then drag down, press Escape or use the close button: the photo you ended on shrinks back into its own thumbnail.

::demo{pattern="lightbox" height="560"}
::

## Built from

- A native [`<dialog>`](https://developer.mozilla.org/docs/Web/HTML/Element/dialog) opened with `command="show-modal"` from each thumbnail button, closed with `closedby="any"`, and pinned to the dark scheme with `data-color-scheme="dark"`.
- [`<sheet-view>`](/elements/sheet-view) with one detent, `detents="large"`: the viewer is a sheet the height of the screen, so dragging it down closes it. `morph` opens it out of the button that was pressed. Only sheet and material tokens change, so the panel is transparent over a near-black scrim that lifts as you drag.
- [`<scroll-carousel>`](/elements/scroll-carousel) of `<figure>` slides, with `--prev` and `--next` buttons.
- A view transition that morphs the photo itself: the CSS names the current thumbnail's image and the current slide's photo `lightbox-photo`, one at a time.
- A short script that opens the viewer on the pressed photo, keeps the current photo marked, and pages with ← and →.

## The code

The HTML, CSS and JavaScript are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add lightbox
```

It writes `lightbox.html`, `lightbox.css` and `lightbox.js` into `ui/lightbox/`. Load the script after the markup:

```html
<script type="module" src="/ui/lightbox/lightbox.js"></script>
```

Replace the sample images with your own, with the real `width` and `height` of each file, so the viewer can size a photo before it loads and the morph knows where it ends.

## Variants

- **A light viewer.** Remove `data-color-scheme="dark"` from the dialog, and the scrim and controls follow the page's scheme.
- **Captions off.** Drop the `<figcaption>` elements; the photo gets the room.
- **Any grid.** The thumbnails can be any layout (a masonry of `grid-lanes`, a single row in a [shelf](/patterns/shelf)); each needs only its button, `data-index` and `commandfor`.
- **Loop.** Add `loop` to the carousel to go from the last photo to the first.

## Accessibility

- The dialog is named "Photos". Opening it moves focus to the photos, where ← and → page; from the buttons, ← and → page too. Escape closes it from anywhere.
- Closing returns focus to the thumbnail of the photo you were looking at, not necessarily the one you opened, so keyboard users land where they are in the grid.
- Each thumbnail button is named by its image's `alt`; each large photo has a full description in its own `alt`. The carousel announces the photo that comes to rest; the visible counter is hidden from screen readers so it isn't read twice.
- Dragging down has alternatives: the close button and Escape. The arrow buttons hide on touch screens, where people swipe.
- Pinch to zoom is the browser's own and stays on inside the slides (`touch-action: pan-x pan-y pinch-zoom`).

## Motion

- The photo morphs from its thumbnail to its place in the viewer on the default spring (`--spring-default`, 750 ms including the settle, no bounce). Only the large photo is drawn, cropped to the thumbnail's square at first, so it never looks stretched.
- The page dims in 250 ms (`--duration-modal`) and the caption, counter and buttons fade in where they end, without stretching out of the thumbnail. Closing shrinks the current photo back into its thumbnail; the controls go at once.
- Dragging down is the sheet's own gesture: the viewer follows the finger and the scrim lifts with it. A swipe that closes slides out instead of morphing.
- Under reduced motion there is no morph and no slide: the viewer appears in place (the sheet skin's crossfade), and paging jumps.

## Platform

::tiers{pattern="lightbox"}
::

Without view transitions the viewer slides up as a sheet and back down. Where the dialog's `beforetoggle` event can't be canceled, the sheet opens without the morph as well.

## Learned from

The morph out of the thumbnail follows photo apps on phones, and the drag down to close follows the sheet studies of Silk. Motion's layout animation examples showed how to keep the crop steady while the photo grows.
