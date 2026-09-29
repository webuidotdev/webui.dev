#!/usr/bin/env node
// Draws the site's icons into public/: the mark is a box inside a box (HTML, and the CSS around
// it) on an accent tile. Uses the starters' dependency-free raster helpers.
//   node apps/website/scripts/icons.mjs
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createCanvas, encodeIco, encodePng, fill, hex, oklch, place, shapes, white } from '../../../starters/scripts/lib/image.mjs'

const publicDir = fileURLToPath(new URL('../public/', import.meta.url))
const colors = {
  accent: oklch(0.545, 0.2, 266), // --accent-9, light
  accentDark: oklch(0.72, 0.14, 266),
  page: oklch(0.993, 0.0024, 262), // --color-bg-page, light
  pageDark: oklch(0.165, 0.0072, 262),
}

const tile = shapes.rect(0, 0, 32, 32, 8)
const inner = shapes.rect(9, 9, 14, 14, 3.5)

function tileIcon(size) {
  const canvas = createCanvas(size, size)
  const scale = size / 32
  fill(canvas, colors.accent, place(tile, scale))
  fill(canvas, white, place(inner, scale))
  return encodePng(canvas)
}

/** Full bleed; `zoom` keeps the mark inside the safe zone of maskable icons. */
function fullIcon(size, zoom = 1) {
  const canvas = createCanvas(size, size)
  fill(canvas, colors.accent, shapes.all())
  const scale = (size / 32) * zoom
  const offset = (size - 32 * scale) / 2
  fill(canvas, white, place(inner, scale, offset, offset))
  return encodePng(canvas)
}

function socialImage() {
  const canvas = createCanvas(1200, 630)
  fill(canvas, colors.page, shapes.all())
  const scale = 8
  const dx = (1200 - 32 * scale) / 2
  const dy = (630 - 32 * scale) / 2
  fill(canvas, colors.accent, place(tile, scale, dx, dy))
  fill(canvas, white, place(inner, scale, dx, dy))
  return encodePng(canvas)
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <style>
    .tile { fill: ${hex(colors.accent)} }
    .box { fill: #ffffff }
    @media (prefers-color-scheme: dark) {
      .tile { fill: ${hex(colors.accentDark)} }
      .box { fill: ${hex(colors.pageDark)} }
    }
  </style>
  <rect class="tile" width="32" height="32" rx="8"/>
  <rect class="box" x="9" y="9" width="14" height="14" rx="3.5"/>
</svg>
`

const files = {
  'icon.svg': svg,
  'favicon.ico': encodeIco(tileIcon(32), 32),
  'apple-touch-icon.png': fullIcon(180, 0.8),
  'icon-192.png': tileIcon(192),
  'icon-512.png': tileIcon(512),
  'icon-mask.png': fullIcon(512, 0.6),
  'og-image.png': socialImage(),
}
for (const [name, content] of Object.entries(files)) {
  writeFileSync(`${publicDir}${name}`, content)
  console.log(`public/${name}`)
}
