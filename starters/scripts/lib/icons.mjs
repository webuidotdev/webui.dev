/**
 * The starters' placeholder icon set: a window with a title bar on an accent tile.
 * Every raster file and the SVG come from the same 32-unit geometry.
 */
import { createCanvas, encodeIco, encodePng, fill, hex, place, shapes, white } from './image.mjs'

const frame = shapes.rect(7, 9, 18, 15, 3.5)
const markShapes = [shapes.outline(frame, 2.5), shapes.intersect(frame, shapes.below(13))]
const tile = shapes.rect(0, 0, 32, 32, 8)

function drawMark(canvas, { scale, dx = 0, dy = 0, color = white }) {
  for (const shape of markShapes) fill(canvas, color, place(shape, scale, dx, dy))
}

/** Icon with transparent rounded corners (favicon, manifest "any" icons). */
function tileIcon(size, colors) {
  const canvas = createCanvas(size, size)
  const scale = size / 32
  fill(canvas, colors.accent, place(tile, scale))
  drawMark(canvas, { scale })
  return encodePng(canvas)
}

/** Full-bleed icon; `zoom` shrinks the mark into the safe zone of maskable icons. */
function fullIcon(size, colors, zoom = 1) {
  const canvas = createCanvas(size, size)
  fill(canvas, colors.accent, shapes.all())
  const scale = (size / 32) * zoom
  const offset = (size - 32 * scale) / 2
  drawMark(canvas, { scale, dx: offset, dy: offset })
  return encodePng(canvas)
}

function socialImage(colors) {
  const canvas = createCanvas(1200, 630)
  fill(canvas, colors.page, shapes.all())
  const scale = 7.5
  const dx = (1200 - 32 * scale) / 2
  const dy = (630 - 32 * scale) / 2
  fill(canvas, colors.accent, place(tile, scale, dx, dy))
  drawMark(canvas, { scale, dx, dy })
  return encodePng(canvas)
}

/** A calm sketch of the template's layout for the manifest's install dialog. */
function screenshot(width, height, layout, colors) {
  const canvas = createCanvas(width, height)
  const unit = Math.round(Math.min(width, height) / 45)
  const line = (x, y, w, h = unit) => fill(canvas, colors.line, shapes.rect(x, y, w, h, h / 2))
  fill(canvas, colors.page, shapes.all())

  const header = unit * 4
  fill(canvas, colors.surface, shapes.rect(0, 0, width, header))
  fill(canvas, colors.border, shapes.rect(0, header - 1, width, 1))
  const logo = unit * 2
  fill(canvas, colors.accent, place(tile, logo / 32, unit * 1.5, (header - logo) / 2))
  drawMark(canvas, { scale: logo / 32, dx: unit * 1.5, dy: (header - logo) / 2 })

  const wide = width > height
  let left = unit * 2
  if (layout === 'app' && wide) {
    const sidebar = unit * 14
    fill(canvas, colors.surface, shapes.rect(0, header, sidebar, height - header))
    fill(canvas, colors.border, shapes.rect(sidebar - 1, header, 1, height - header))
    for (let i = 0; i < 5; i++) line(unit * 1.5, header + unit * (2 + i * 2.5), sidebar - unit * (4 + (i % 3)))
    left = sidebar + unit * 2
  }

  const right = width - unit * 2
  const column = layout === 'app' ? right - left : Math.min(right - left, unit * 32)
  const x = layout === 'app' ? left : (width - column) / 2
  let y = header + unit * 3
  line(x, y, column * 0.45, unit * 1.6)
  y += unit * 3
  for (let i = 0; i < 3; i++) {
    line(x, y, column * (i === 2 ? 0.6 : 0.95))
    y += unit * 1.8
  }
  y += unit * 1.5

  if (layout !== 'blank') {
    const columns = wide ? 3 : 1
    const gap = unit * 1.5
    const cardWidth = (column - gap * (columns - 1)) / columns
    const cardHeight = unit * 8
    const rows = wide ? 2 : 4
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const cx = x + col * (cardWidth + gap)
        const cy = y + row * (cardHeight + gap)
        if (cy + cardHeight > height - (layout === 'app' && !wide ? unit * 6 : unit * 2)) continue
        fill(canvas, colors.border, shapes.rect(cx - 1, cy - 1, cardWidth + 2, cardHeight + 2, unit + 1))
        fill(canvas, colors.surface, shapes.rect(cx, cy, cardWidth, cardHeight, unit))
        line(cx + unit * 1.5, cy + unit * 1.5, cardWidth * 0.5, unit * 1.2)
        line(cx + unit * 1.5, cy + unit * 4, cardWidth * 0.75)
      }
    }
  }

  if (layout === 'app' && !wide) {
    const bar = unit * 5
    fill(canvas, colors.surface, shapes.rect(0, height - bar, width, bar))
    fill(canvas, colors.border, shapes.rect(0, height - bar, width, 1))
    for (let i = 0; i < 4; i++) {
      const cx = (width / 4) * (i + 0.5)
      fill(canvas, i === 0 ? colors.accent : colors.line, shapes.circle(cx, height - bar / 2, unit * 0.9))
    }
  }
  return encodePng(canvas)
}

export function iconSvg(colors) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <style>
    .tile { fill: ${hex(colors.accent)} }
    .mark { fill: ${hex(white)} }
    .frame { fill: none; stroke: ${hex(white)}; stroke-width: 2.5 }
    @media (prefers-color-scheme: dark) {
      .tile { fill: ${hex(colors.accentDark)} }
      .mark { fill: ${hex(colors.pageDark)} }
      .frame { stroke: ${hex(colors.pageDark)} }
    }
  </style>
  <rect class="tile" width="32" height="32" rx="8"/>
  <rect class="frame" x="7" y="9" width="18" height="15" rx="3.5"/>
  <path class="mark" d="M7 13v-.5A3.5 3.5 0 0 1 10.5 9h11a3.5 3.5 0 0 1 3.5 3.5v.5z"/>
</svg>
`
}

/** Every image file of a starter, keyed by file name. */
export function renderImages(layout, colors) {
  const favicon = tileIcon(32, colors)
  return {
    'favicon.ico': encodeIco(favicon, 32),
    'icon.svg': iconSvg(colors),
    'apple-touch-icon.png': fullIcon(180, colors, 1),
    'icon-192.png': tileIcon(192, colors),
    'icon-512.png': tileIcon(512, colors),
    'icon-mask.png': fullIcon(512, colors, 0.8),
    'og-image.png': socialImage(colors),
    'screenshot-wide.png': screenshot(1280, 720, layout, colors),
    'screenshot-narrow.png': screenshot(720, 1280, layout, colors),
  }
}
