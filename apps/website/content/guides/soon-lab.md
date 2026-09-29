---
title: Soon lab
description: Elements and CSS built on APIs that only some browsers have today. Each one is marked, and each one has a fallback.
order: 8
---

The Soon lab is where webui.dev tries what the platform is about to make possible. Everything here is built on APIs with **limited availability**, badged as such, and ships with a fallback that works everywhere else. Lab items are experimental: their APIs may change, and none of them blocks a release.

## Elements

### Navigation stack

`<view-stack>` is an iOS-style navigation stack: push and pop views with the `--push` and `--back` commands, swipe back from the edge, and watch large titles collapse as you scroll. It uses element-scoped view transitions where the browser has them, document transitions otherwise, and an instant update as the last resort. It integrates with the Navigation API, so the browser's back button works.

### Mini player

`<mini-player>` moves any content, a video or a live call, into a Document Picture-in-Picture window that floats above other apps. Where that API is missing, it becomes a floating panel inside the page that you can drag.

## CSS

| Feature | What it gives | Where it's missing |
| --- | --- | --- |
| `::scroll-button`, `::scroll-marker` | Carousel buttons and dots with no script | Buttons that send `--prev`, `--next` and `--go` commands |
| Anchored container queries | Arrows that flip with their popover's position | A fixed arrow side |
| `corner-shape: squircle` | Continuous corners | Round corners |
| `scroll-state()` queries | A tab bar that shrinks while scrolling | The scroll area's direction state |
| `animation-trigger` | Animations that start on scroll | Entry effects through a view timeline |
| `interest-delay` | Hover delays in CSS | Delays in the interest invoker polyfill |
| `if()` and `@function` | Computed tokens | Static tokens |
| `interactivity: inert` | Inert regions from CSS | The `inert` attribute |
| `display: grid-lanes` | Masonry layouts | CSS columns |

## Proposals we follow

- **`focusgroup`**: arrow-key navigation declared in HTML. The roving focus controller defers to it as soon as it exists.
- **`referenceTarget`**: lets IDs point into a shadow root, which would let a dialog owned by an element receive native commands.

## Status today

::tiers{features="view-transitions-element-scoped,document-picture-in-picture,scroll-buttons,scroll-markers,corner-shape,container-scroll-state-queries,if,function,interactivity,grid-lanes,focusgroup,referencetarget"}
::
