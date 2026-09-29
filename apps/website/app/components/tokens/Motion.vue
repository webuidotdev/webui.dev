<script setup lang="ts">
// Easing curves (plotted, and played at the duration they're used with) and durations.
import type { Token } from '~/composables/useTokens'

const props = defineProps<{ kind: 'easing' | 'duration'; tokens: Token[] }>()
const byName = computed(() => new Map(props.tokens.map((token) => [token.name, token])))

const curves = [
  { name: '--ease-out', use: 'Entering and exiting', duration: '--duration-modal' },
  { name: '--ease-in-out', use: 'Moving on screen', duration: '--duration-tab' },
  { name: '--ease-drawer', use: 'Sheets and drawers', duration: '--duration-sheet' },
  { name: '--spring-default', use: 'Springs, no bounce', duration: '--spring-default-duration' },
  { name: '--spring-release', use: 'After a flick, a little bounce', duration: '--spring-release-duration' },
]

const milliseconds = (token: Token | undefined) => {
  const value = token?.value as { value?: number; unit?: string } | undefined
  if (!value || value.value === undefined) return 0
  return value.unit === 's' ? value.value * 1000 : value.value
}

/** An SVG path for the curve, in a 100×100 box with room for overshoot. */
function plot(token: Token | undefined) {
  if (!token) return ''
  const linear = token.css.match(/^linear\((.*)\)$/)
  if (linear?.[1]) {
    const points = linear[1].split(',').map((part) => Number.parseFloat(part))
    return points.map((y, index) => `${index ? 'L' : 'M'}${((index / (points.length - 1)) * 100).toFixed(2)},${(100 - y * 100).toFixed(2)}`).join(' ')
  }
  const bezier = token.css.match(/cubic-bezier\(([^)]*)\)/)?.[1]?.split(',').map(Number)
  const [x1 = 0, y1 = 0, x2 = 1, y2 = 1] = bezier ?? (Array.isArray(token.value) ? (token.value as number[]) : [])
  return `M0,100 C${x1 * 100},${100 - y1 * 100} ${x2 * 100},${100 - y2 * 100} 100,0`
}

const rows = computed(() =>
  curves
    .map((curve) => {
      const token = byName.value.get(curve.name)
      return token ? { ...curve, token, path: plot(token), ms: milliseconds(byName.value.get(curve.duration)) } : undefined
    })
    .filter((row) => row !== undefined),
)

const slow = ref(false)
const dots = useTemplateRef<HTMLElement[]>('dots')

function play(index: number) {
  const row = rows.value[index]
  const dot = dots.value?.[index]
  const track = dot?.parentElement
  if (!row || !dot || !track) return
  const distance = track.clientWidth - dot.offsetWidth
  const direction = getComputedStyle(track).direction === 'rtl' ? -1 : 1
  dot.getAnimations().forEach((animation) => animation.cancel())
  dot.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${distance * direction}px)` }], {
    duration: (row.ms || 400) * (slow.value ? 4 : 1),
    easing: row.token.css,
    fill: 'forwards',
  })
}

const durations = computed(() =>
  props.tokens
    .filter((token) => token.type === 'duration' && /^--(duration|stagger)-/.test(token.name))
    .map((token) => ({ token, ms: milliseconds(token) })),
)
const longest = computed(() => Math.max(1, ...durations.value.map((entry) => entry.ms)))
</script>

<template>
  <div v-if="kind === 'easing'" class="token-curves">
    <label class="token-curves-slow switch-row">
      Slow motion (4×)
      <input v-model="slow" type="checkbox" role="switch">
    </label>
    <ul role="list">
      <li v-for="(row, index) in rows" :key="row.name" class="token-curve">
        <svg class="token-curve-plot" viewBox="-4 -24 108 148" aria-hidden="true">
          <path class="token-curve-grid" d="M0,0 H100 M0,100 H100" />
          <path class="token-curve-line" :d="row.path" />
        </svg>
        <div class="token-curve-text">
          <code class="token-name">{{ row.name }}</code>
          <span class="token-description">{{ row.use }} · {{ row.ms }} ms</span>
          <div class="token-curve-track">
            <span ref="dots" class="token-curve-dot" />
          </div>
        </div>
        <button type="button" data-size="sm" :aria-label="`Play ${row.name}`" @click="play(index)">Play</button>
      </li>
    </ul>
  </div>
  <ul v-else role="list" class="token-durations">
    <li v-for="entry in durations" :key="entry.token.name" class="token-duration">
      <code class="token-name">{{ entry.token.name }}</code>
      <span class="token-duration-bar" :style="{ inlineSize: `${Math.max(0.5, (entry.ms / longest) * 100)}%` }" aria-hidden="true" />
      <span class="token-duration-value">{{ entry.ms }} ms</span>
    </li>
  </ul>
</template>
