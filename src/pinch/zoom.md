---
title: Zoom
summary: A photo, a map or a plan you can look into. The place between your fingers stays between them.
for: See the details of a photo or a map
is: <zoom-view>
also: image, map, gallery
platform: touch events, native scrolling, ElementInternals
touch: Pinch, or tap twice
cursor: Ctrl and the wheel, a trackpad pinch, or double click
keyboard: + and − to zoom, arrows to move, 0 to go back
default: From 1 to 5 times
yours: `zoom="2"`, where it begins; `max="8"`, how close it may get
knobs: zoom 1 5 0.1 "" 1
---

```html demo
<div class="stack" style="max-inline-size: 30rem">
  <zoom-view id="map" aria-label="Map of the islands" style="block-size: 18rem">
    <svg viewBox="0 0 480 288" role="img" aria-label="Islands between Uno and Takamatsu" style="display: block; inline-size: 100%">
      <rect width="480" height="288" fill="oklch(0.88 0.05 235)"/>
      <path d="M0 0h480v44c-60 22-96-6-150 14-44 16-92-12-140 6S66 60 0 72Z" fill="oklch(0.93 0.04 130)"/>
      <path d="M0 288v-38c70-22 120 10 190-8 70-20 130 14 290-14v60Z" fill="oklch(0.93 0.04 130)"/>
      <path d="M150 124c20-20 62-22 74 0s-6 46-34 48-60-26-40-48Z" fill="oklch(0.9 0.06 135)"/>
      <path d="M300 112c26-14 66 0 70 24s-30 38-58 28-38-38-12-52Z" fill="oklch(0.9 0.06 135)"/>
      <path d="M262 186c8-6 22-2 22 8s-14 14-22 8-8-10 0-16Z" fill="oklch(0.9 0.06 135)"/>
      <path d="M190 62c4 30-6 40-4 56M210 170c30 30 60 40 96 74" fill="none" stroke="oklch(0.55 0.16 281)" stroke-width="2" stroke-dasharray="1 6" stroke-linecap="round"/>
      <g fill="oklch(0.3 0.04 281)" font-size="11" text-anchor="middle">
        <text x="186" y="34">Uno</text><text x="187" y="150">Naoshima</text><text x="336" y="142">Teshima</text>
        <text x="272" y="220" font-size="6">Ogijima</text><text x="312" y="268">Takamatsu</text>
      </g>
    </svg>
  </zoom-view>
  <div class="row">
    <button class="icon" command="--zoom-out" commandfor="map" aria-label="Zoom out">−</button>
    <button class="icon" command="--zoom-in" commandfor="map" aria-label="Zoom in">+</button>
    <button class="plain" command="--zoom-reset" commandfor="map">Whole map</button>
  </div>
</div>
```

| | |
| --- | --- |
| `zoom="2"` | How close, from 1. Also a property |
| `max="5"` | How close it may get |
| `--zoom-in` `--zoom-out` `--zoom-reset` | Commands for buttons |
| `zoomchange` | Event, `detail.zoom` |
| `:state(zoomed)` | It is closer than 1 |

Put an image, a video, an SVG or any HTML inside. Moving around is native scrolling, with its own momentum.
