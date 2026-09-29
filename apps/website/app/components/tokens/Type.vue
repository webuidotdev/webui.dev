<script setup lang="ts">
// Type roles, each set in itself: size, line height, weight and tracking from the tokens.
import type { Token } from '~/composables/useTokens'

const props = defineProps<{ tokens: Token[] }>()
const byName = computed(() => new Map(props.tokens.map((token) => [token.name, token])))

const roles = [
  { role: 'display', label: 'Display', weight: 600, sample: 'Extended HTML and CSS' },
  { role: 'title', label: 'Title', weight: 600, sample: 'Sheets that feel native' },
  { role: 'heading', label: 'Heading', weight: 600, sample: 'Detents and gestures' },
  { role: 'body', label: 'Body', weight: 400, sample: 'Elements add behavior to the HTML you write, and the platform does the rest.' },
  { role: 'caption', label: 'Caption', weight: 400, sample: 'Updated 2 minutes ago' },
  { role: 'control', label: 'Control', weight: 500, sample: 'Save changes' },
]

const pixels = (token: Token | undefined) => {
  const value = token?.value as { value?: number; unit?: string } | undefined
  if (!value?.value) return undefined
  return value.unit === 'rem' ? value.value * 16 : value.value
}
const describe = (role: string, weight: number) => {
  const size = pixels(byName.value.get(`--text-${role}`))
  const leading = byName.value.get(`--leading-${role}`)?.value
  const parts = [size ? `${size}px` : undefined, typeof leading === 'number' ? String(leading) : undefined, String(weight)]
  return parts.filter(Boolean).join(' / ')
}
</script>

<template>
  <dl class="token-type">
    <div v-for="entry in roles" :key="entry.role" class="token-type-row">
      <dt>
        <span class="token-type-label">{{ entry.label }}</span>
        <code>--text-{{ entry.role }}</code>
        <span class="token-type-metrics">{{ describe(entry.role, entry.weight) }}</span>
      </dt>
      <dd
        :style="{
          fontSize: `var(--text-${entry.role})`,
          lineHeight: entry.role === 'control' ? 'var(--leading-body)' : `var(--leading-${entry.role})`,
          fontWeight: entry.weight,
          letterSpacing: entry.role === 'display' ? 'var(--tracking-display)' : undefined,
        }"
      >
        {{ entry.sample }}
      </dd>
    </div>
  </dl>
</template>
