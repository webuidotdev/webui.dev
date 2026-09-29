// CSS springs from Motion's spring generator. `duration` is the perceptual
// (visual) duration, as in Motion's CSS spring tool: the returned CSS duration is
// longer because it includes the settle after the motion visually arrives.

import { spring } from 'motion'

export function cssSpring({ duration, bounce }) {
  const generator = spring(duration, bounce)
  const [, ms, easing] = /^(\d+(?:\.\d+)?)ms (linear\(.+\))$/.exec(generator.toString()) ?? []
  if (!easing) throw new Error(`Unexpected spring output for ${duration}/${bounce}`)
  const total = Number(ms)
  const progress = (t) => generator.next(t * total).value
  return { duration: total, easing, bezier: fitBezier(progress) }
}

// Closest cubic-bezier(), for tools that cannot read linear() (DTCG cubicBezier).
function fitBezier(progress) {
  const samples = Array.from({ length: 61 }, (_, i) => [i / 60, progress(i / 60)])
  const overshoots = samples.some(([, y]) => y > 1.0001)
  const error = ([x1, y1, x2, y2]) => {
    if (x1 < 0 || x1 > 1 || x2 < 0 || x2 > 1) return Infinity
    if (!overshoots && (y1 > 1 || y2 > 1)) return Infinity
    return samples.reduce((sum, [t, y]) => sum + (bezierAt(x1, y1, x2, y2, t) - y) ** 2, 0)
  }
  const best = nelderMead(error, [0.2, 0.8, 0.3, 1])
  return best.map((value) => Number(value.toFixed(3)))
}

function bezierAt(x1, y1, x2, y2, x) {
  const curve = (a, b, s) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3
  let lo = 0
  let hi = 1
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    if (curve(x1, x2, mid) < x) lo = mid
    else hi = mid
  }
  return curve(y1, y2, (lo + hi) / 2)
}

function nelderMead(f, start, iterations = 2000) {
  let simplex = [start, ...start.map((_, i) => start.map((v, j) => (i === j ? v + 0.1 : v)))]
    .map((point) => ({ point, value: f(point) }))
  const combine = (a, b, t) => a.map((v, i) => v + t * (b[i] - v))
  for (let n = 0; n < iterations; n++) {
    simplex.sort((a, b) => a.value - b.value)
    const worst = simplex.at(-1)
    const centroid = start.map((_, i) => simplex.slice(0, -1).reduce((sum, { point }) => sum + point[i], 0) / (simplex.length - 1))
    const reflected = combine(centroid, worst.point, -1)
    const fr = f(reflected)
    if (fr < simplex[0].value) {
      const expanded = combine(centroid, worst.point, -2)
      const fe = f(expanded)
      simplex[simplex.length - 1] = fe < fr ? { point: expanded, value: fe } : { point: reflected, value: fr }
    } else if (fr < simplex.at(-2).value) {
      simplex[simplex.length - 1] = { point: reflected, value: fr }
    } else {
      const contracted = combine(centroid, worst.point, 0.5)
      const fc = f(contracted)
      if (fc < worst.value) simplex[simplex.length - 1] = { point: contracted, value: fc }
      else simplex = simplex.map(({ point }) => combine(simplex[0].point, point, 0.5)).map((point) => ({ point, value: f(point) }))
    }
  }
  return simplex.toSorted((a, b) => a.value - b.value)[0].point
}
