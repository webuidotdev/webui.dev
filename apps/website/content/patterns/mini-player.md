---
title: Mini player
description: A video that keeps playing while you read. It floats into a corner when it scrolls away, docks when you come back, and pops out into a window that stays above your other windows.
---

A video that stays with you. Press play and scroll: when the video leaves the screen it floats into a corner, and when you scroll back it docks in its place again. The picture-in-picture button moves it into a small window that stays above every other window, even when you switch tabs. Drag the floating card to another corner, or throw it there.

::demo{pattern="mini-player" height="560" fit="viewport" padding="0"}
::

The demo runs in a frame, where browsers don't open windows, so the picture-in-picture button floats the card instead. [Open the demo on its own](/demos/mini-player){target="_blank"} in Chrome, Edge or Firefox on a desktop to see the window.

## Built from

- [`<mini-player>`](/elements/mini-player): the window, the floating card, the drag and the morph between the page and the corner.
- Invoker commands: the picture-in-picture and back buttons are `commandfor` + `--pop-out` and `--pop-in`, with no script.
- An `IntersectionObserver` in `mini-player.js` that floats the playing video when three quarters of it have scrolled away, and docks it when more than half is back. The gap between the two keeps a scroll near the edge from flipping it back and forth.
- The `<mini-player>` skin for the card, and the design system's tokens for the page.

## The code

The HTML, CSS and JavaScript are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add mini-player
```

Swap the painted picture for your video. Keep `playsinline`, so phones don't take it full screen:

```html
<mini-player id="mini-player" aria-label="Harbor at dawn">
  <div class="mini-player-screen" data-playing>
    <video class="mini-player-video" src="/harbor.mp4" playsinline autoplay muted loop></video>
    …
  </div>
</mini-player>
```

Floating on scroll uses the floating card, never a window: a window can only open from a click or a key press. It doesn't morph either: a morph holds the page still for half a second, which would stop the scroll that started it.

```js
player.popOut({ mode: 'floating', morph: false })
player.popIn({ morph: false })
```

## Variants

- **Always the card.** `prefer="floating"` keeps the player in the page everywhere, for content that shouldn't leave it, such as a checkout timer.
- **No scroll follow.** Leave out the `IntersectionObserver` block and the player moves only when asked.
- **Another corner.** `corner="end-start"` starts the card at the bottom left (bottom right in right-to-left pages). Listen to `cornerchange` to remember where people put it.
- **A bigger card.** `--mini-player-width-override: 26rem` on the page, or a `width` attribute, which also sizes the window.

## Accessibility

- The buttons over the video have names ("Pop out the video", "Back to the page", "Close the player") and are 40 px, 44 px on touch screens. On a phone the floating card hides its title to keep them that size; the card is still named after the video.
- The floating card is a region named after the video. With the card focused, the arrow keys move it between corners and Escape brings it back, so dragging is never the only way.
- Floating on scroll moves no focus. The pop-out button hides once the player is out, so keyboard focus moves to the card. Back in the page, focus returns to the button that popped the player out when it was inside the player.
- The picture is decorative (`aria-hidden`); a real video brings its own captions track.
- The live badge is text, so it survives forced colors, where it gets a border.

## Motion

- Popping out and docking with a click morph the player between its place and its corner with a view transition, over 500 ms on `--ease-drawer`. Floating on scroll doesn't morph, so the scroll never stops: the card scales in from its corner in 250 ms and leaves faster. A key press doesn't animate at all.
- A drag follows the finger 1:1 and rubber-bands past the edges. Let go and the card springs to the corner your throw points at, starting at your finger's speed, with a little bounce only after a flick.
- The card lifts while you hold it: a deeper shadow, no scale.
- Touch the card while it flies and it stops under your finger.
- Under reduced motion nothing morphs or scales: the card crossfades in and out, a drop lands on the default spring without bounce, and the painted waves stand still.

## Platform

::tiers{pattern="mini-player"}
::

Without Document Picture-in-Picture (Safari, phones, frames) the button floats the card. Without view transitions the card scales in from its corner.

## Learned from

The floating card follows the picture-in-picture video on iPhone and iPad: it lands in the corner a throw points at, using the momentum projection from Apple's "Designing Fluid Interfaces" talk. Following the reader down the page is the mini player that video sites and news sites use for a playing video. The window is Chrome's Document Picture-in-Picture API.
