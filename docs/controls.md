---
title: Controls
summary: The library starts here. A person has a finger, a cursor, a pen or a keyboard, and each of them can do everything.
for: See what each hand can do
---

{{controls}}

## What we hold on to

- **One move.** Hold, slide and let go is one gesture, not three taps. A menu works like that by touch and by mouse.
- **It follows.** What you hold stays under the finger. What you throw keeps its speed. What you let go too early goes back.
- **You can change your mind.** Slide away before you let go, or press Escape in the middle of a drag, and nothing happened.
- **Nothing is hidden in a gesture.** Every swipe and hold has a button you can see and a key you can press.
- **A pen is a mouse with a better tip.** It drags, holds and draws a selection, and on a tablet it scrolls.
- **Nobody has to drag.** What a drag does, a button does as well: `--reveal` for a swipe row and `--move-up` for a list.
- **Every screen gets its own place.** A [sheet](/swipe/sheet) comes from below on a phone and is at its button on a desktop. A menu stays at the finger, so that one move still reaches it.
- **Scrolling comes first.** A finger that moves at once scrolls the page. It has to stay for a moment to hold something.

All of it runs on one small [gesture engine](/build/gesture), and scrolling is the browser's own.
