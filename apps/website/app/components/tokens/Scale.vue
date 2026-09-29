<script setup lang="ts">
// Space, radius and shadow scales, drawn with their live values.
import type { Token } from '~/composables/useTokens'

const props = defineProps<{ kind: 'space' | 'radius' | 'shadow'; tokens: Token[] }>()

const patterns = {
  space: /^--space-\d$/,
  radius: /^--radius-(xs|sm|md|lg|xl|2xl|3xl|4xl|full)$/,
  shadow: /^--shadow-(\d|border|border-hover)$/,
}
const list = computed(() => props.tokens.filter((token) => patterns[props.kind].test(token.name)))

const label = (token: Token) => {
  const value = token.value as { value?: number; unit?: string } | undefined
  if (props.kind === 'shadow') return token.description ?? ''
  if (value && typeof value === 'object' && 'value' in value && value.value !== undefined) {
    const px = value.unit === 'rem' ? value.value * 16 : value.value
    return value.unit === 'rem' ? `${value.value}rem · ${px}px` : `${value.value}${value.unit ?? ''}`
  }
  return token.css
}
</script>

<template>
  <ul role="list" class="token-scale" :data-kind="kind">
    <li v-for="token in list" :key="token.name" class="token-scale-item">
      <span
        class="token-scale-sample"
        :style="
          kind === 'space'
            ? { inlineSize: `var(${token.name})` }
            : kind === 'radius'
              ? { borderRadius: `var(${token.name})` }
              : { boxShadow: `var(${token.name})` }
        "
        aria-hidden="true"
      />
      <code class="token-name">{{ token.name }}</code>
      <span class="token-scale-value">{{ label(token) }}</span>
    </li>
  </ul>
</template>
