---
title: Story viewer
description: Full-screen stories with tap zones and progress bars. Swipe between people, press and hold to pause.
---

Press an avatar and that person's stories fill the screen. Each plays for five seconds while its bar fills, then the next one follows, then the next person. Tap the end of the screen (or press →) to skip ahead, the start to go back, swipe to another person, and press and hold to pause. Switch the preview to the phone size to see it the way it is meant to be held.

::demo{pattern="story-viewer" height="560"}
::

## Built from

- A native [`<dialog>`](https://developer.mozilla.org/docs/Web/HTML/Element/dialog) opened with `command="show-modal"` from each avatar and pinned to the dark scheme.
- [`<scroll-carousel snap-align="center">`](/elements/scroll-carousel) with one slide per person: swipes, trackpads and mouse drags move between people natively, and on wide screens the neighbors peek at the sides.
- [`<scroll-scene axis="inline">`](/elements/scroll-scene) in each slide: its `--scene` timeline follows that person across the carousel, and the stage's `@keyframes` bind to it, so a person recedes as they leave the middle.
- Progress bars that are CSS animations: the current bar's `::after` fills over `--story-viewer-duration`, and its `animationend` moves the story on.
- A script for the tap zones, the keys, press and hold, the pause button and a hidden page.

## The code

The HTML, CSS and JavaScript are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add story-viewer
```

Load the script after the markup:

```html
<script type="module" src="/ui/story-viewer/story-viewer.js"></script>
```

## Variants

- **Longer stories.** Set `--story-viewer-duration` on the dialog, or on one story's person for their stories only.
- **Photos and video.** A story is any element: put an `<img>` or a muted `<video>` inside `.story-viewer-frame`. For a video, set the duration from its length.
- **No peeking.** Set `--slide-size: 100%` on the carousel for one person at a time on every screen.

## Accessibility

- The pause button comes first in the dialog, so keyboard and screen reader users reach it before a story moves on (WCAG 2.2.2). It is a toggle button: pressed means paused.
- The tap zones are real buttons, "Previous story" and "Next story", so they work with Enter and Space and switch access. ← and → do the same from anywhere in the viewer.
- Only the current story is in the page (the others are `hidden`), so screen readers read what is on screen. The progress bars are decoration for them.
- Press and hold turns off the long-press menu and text selection on the stories only.
- Escape and the close button close the viewer, and so does the end of the last story; focus returns to the avatar.

## Motion

- The bars fill linearly over the story's time. Under reduced motion they keep filling: they tell you how long a story stays.
- Between people the leaving one scales to 0.9 and dims as it leaves the middle, tied to the scroll by the scene's timeline, so it follows your finger exactly. Under reduced motion that effect is off and moves between people jump.
- Holding hides the chrome in 150 ms on `--ease-out`, so the story shows whole.

## Platform

::tiers{pattern="story-viewer"}
::

Where scroll-driven animations are missing (Firefox), `scroll-scene` scrubs the same keyframes from the scroll position.

## Learned from

Tap zones, press and hold and the segmented progress bar come from the story formats of social apps.
