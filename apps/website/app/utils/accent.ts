// The site's accent: two numbers (--accent-hue, --accent-chroma) that every accent token derives
// from. They apply through one adopted stylesheet (no style attribute, so a strict CSP holds), and
// chroma is capped so the solid step stays inside sRGB for the chosen hue: browsers clip colors
// outside the display's gamut instead of mapping them, which shifts their hue.

export const DEFAULT_ACCENT = { hue: 266, chroma: 0.2 } as const
export const ACCENT_STORAGE = 'accent'

/** OKLCH to linear sRGB (Björn Ottosson's matrices). */
function linearSrgb(l: number, c: number, h: number) {
  const a = c * Math.cos((h * Math.PI) / 180)
  const b = c * Math.sin((h * Math.PI) / 180)
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ]
}

const inside = (l: number, c: number, h: number) => linearSrgb(l, c, h).every((channel) => channel >= -1e-4 && channel <= 1 + 1e-4)

/** The most chroma the solid step (lightness ≈ 0.55) holds inside sRGB at this hue, with 5% room. */
export function maxAccentChroma(hue: number, lightness = 0.55) {
  let low = 0
  let high = 0.4
  for (let i = 0; i < 24; i++) {
    const mid = (low + high) / 2
    if (inside(lightness, mid, hue)) low = mid
    else high = mid
  }
  return Number((low * 0.95).toFixed(3))
}

/** The stylesheet text for an accent. */
export const accentCss = (hue: number, chroma: number) => `:root { --accent-hue: ${Math.round(hue)}; --accent-chroma: ${chroma}; }`
