<script setup lang="ts">
// System color tokens: a sample drawn with the live variable, the name, the value in the current
// theme and scheme, and what it's for.
import type { Token } from '~/composables/useTokens'

defineProps<{ tokens: Token[] }>()
const resolve = useResolvedColor()
const value = (token: Token) => {
  const resolved = resolve(token)
  if (!resolved) return token.css
  return resolved.alpha === undefined ? resolved.hex : `${resolved.hex} at ${Math.round(resolved.alpha * 100)}%`
}
/** The fill a text color is meant for: on-accent text on the accent, inverse text on the inverse surface. */
function surface(name: string) {
  if (name === '--color-text-inverse') return 'var(--color-bg-inverse)'
  const on = name.match(/^--color-text-on-(\w+)$/)?.[1]
  return on ? `var(--color-${on}-solid)` : 'var(--color-bg-page)'
}
const kind = (name: string) => (name.startsWith('--color-text-') ? 'text' : name.startsWith('--color-border-') ? 'border' : 'fill')
</script>

<template>
  <ul role="list" class="token-colors">
    <li v-for="token in tokens" :key="token.name" class="token-color">
      <span
        class="token-color-sample"
        :data-kind="kind(token.name)"
        :style="
          kind(token.name) === 'text'
            ? { color: `var(${token.name})`, backgroundColor: surface(token.name) }
            : kind(token.name) === 'border'
              ? { borderColor: `var(${token.name})` }
              : { backgroundColor: `var(${token.name})` }
        "
        aria-hidden="true"
      />
      <span class="token-color-text">
        <code class="token-name">{{ token.name }}</code>
        <span v-if="token.description" class="token-description">{{ token.description }}</span>
      </span>
      <code class="token-value">{{ value(token) }}</code>
    </li>
  </ul>
</template>
