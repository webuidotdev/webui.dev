/**
 * Just enough raster graphics for the starter icons: anti-aliased shapes from signed distance
 * functions, composited in straight alpha, encoded as PNG (zlib) and ICO. No dependencies.
 */
import { deflateSync } from 'node:zlib'

/** OKLCH (the space of the design tokens) → 8-bit sRGB. */
export function oklch(l, c, h, alpha = 1) {
  const a = c * Math.cos((h * Math.PI) / 180)
  const b = c * Math.sin((h * Math.PI) / 180)
  const lc = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const mc = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const sc = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  const linear = [
    4.0767416621 * lc - 3.3077115913 * mc + 0.2309699292 * sc,
    -1.2684380046 * lc + 2.6097574011 * mc - 0.3413193965 * sc,
    -0.0041960863 * lc - 0.7034186147 * mc + 1.707614701 * sc,
  ]
  const [r, g, bl] = linear.map((value) => {
    const v = Math.min(1, Math.max(0, value))
    return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055))
  })
  return { r, g, b: bl, a: alpha }
}

export function hex({ r, g, b }) {
  return `#${[r, g, b].map(v => v.toString(16).padStart(2, '0')).join('')}`
}

export const white = { r: 255, g: 255, b: 255, a: 1 }

export function createCanvas(width, height) {
  return { width, height, data: new Float64Array(width * height * 4) }
}

/** Paints a shape given by its signed distance in pixels (negative inside). */
export function fill(canvas, color, distance) {
  const { width, height, data } = canvas
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const coverage = Math.min(1, Math.max(0, 0.5 - distance(x + 0.5, y + 0.5)))
      if (coverage === 0) continue
      const i = (y * width + x) * 4
      const alpha = color.a * coverage
      const below = data[i + 3]
      const out = alpha + below * (1 - alpha)
      for (const [k, value] of [[0, color.r], [1, color.g], [2, color.b]]) {
        data[i + k] = (value * alpha + data[i + k] * below * (1 - alpha)) / out
      }
      data[i + 3] = out
    }
  }
}

export const shapes = {
  rect: (x, y, w, h, radius = 0) => (px, py) => {
    const qx = Math.abs(px - (x + w / 2)) - (w / 2 - radius)
    const qy = Math.abs(py - (y + h / 2)) - (h / 2 - radius)
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radius
  },
  circle: (cx, cy, r) => (px, py) => Math.hypot(px - cx, py - cy) - r,
  outline: (shape, width) => (px, py) => Math.abs(shape(px, py)) - width / 2,
  intersect: (a, b) => (px, py) => Math.max(a(px, py), b(px, py)),
  below: y => (_px, py) => py - y,
  all: () => () => -1,
}

/** Maps a shape drawn in a 32-unit box to pixels: scale and offset. */
export function place(shape, scale, dx = 0, dy = 0) {
  return (px, py) => shape((px - dx) / scale, (py - dy) / scale) * scale
}

export function encodePng(canvas) {
  const { width, height, data } = canvas
  const stride = width * 4
  const pixels = new Uint8Array(width * height * 4)
  for (let i = 0; i < data.length; i++) pixels[i] = Math.round(i % 4 === 3 ? data[i] * 255 : data[i])

  const raw = Buffer.alloc((stride + 1) * height)
  const empty = new Uint8Array(stride)
  for (let y = 0; y < height; y++) {
    const row = pixels.subarray(y * stride, (y + 1) * stride)
    const above = y > 0 ? pixels.subarray((y - 1) * stride, y * stride) : empty
    let best
    let bestType = 0
    let bestScore = Infinity
    for (let type = 0; type < 5; type++) {
      const filtered = filterRow(type, row, above)
      let score = 0
      for (const value of filtered) score += value < 128 ? value : 256 - value
      if (score < bestScore) {
        best = filtered
        bestType = type
        bestScore = score
      }
    }
    raw[y * (stride + 1)] = bestType
    raw.set(best, y * (stride + 1) + 1)
  }

  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header.set([8, 6, 0, 0, 0], 8)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

/** An .ico with a single PNG image, which every current browser reads. */
export function encodeIco(png, size) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(1, 4)
  const entry = Buffer.alloc(16)
  entry[0] = size % 256
  entry[1] = size % 256
  entry.writeUInt16LE(1, 4)
  entry.writeUInt16LE(32, 6)
  entry.writeUInt32LE(png.length, 8)
  entry.writeUInt32LE(header.length + entry.length, 12)
  return Buffer.concat([header, entry, png])
}

function filterRow(type, row, above) {
  const out = new Uint8Array(row.length)
  for (let i = 0; i < row.length; i++) {
    const left = i >= 4 ? row[i - 4] : 0
    const up = above[i]
    const upLeft = i >= 4 ? above[i - 4] : 0
    const predictor = type === 1 ? left
      : type === 2 ? up
        : type === 3 ? (left + up) >> 1
          : type === 4 ? paeth(left, up, upLeft)
            : 0
    out[i] = (row[i] - predictor) & 0xFF
  }
  return out
}

function paeth(a, b, c) {
  const p = a + b - c
  const pa = Math.abs(p - a)
  const pb = Math.abs(p - b)
  const pc = Math.abs(p - c)
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function crc32(bytes) {
  let c = 0xFFFFFFFF
  for (const byte of bytes) c = crcTable[(c ^ byte) & 0xFF] ^ (c >>> 8)
  return (c ^ 0xFFFFFFFF) >>> 0
}

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length)
  out.writeUInt32BE(data.length, 0)
  out.write(type, 4, 'ascii')
  data.copy(out, 8)
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length)
  return out
}
