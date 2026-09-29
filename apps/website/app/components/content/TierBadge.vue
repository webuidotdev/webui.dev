<script setup lang="ts">
// :tier-badge{tier="newly"} — our support tier for a platform feature (see the support policy).
import { tiers, type Tier } from '#shared/tiers'

const props = withDefaults(defineProps<{ tier?: Tier | string; short?: boolean }>(), { tier: 'widely', short: false })
const tones: Record<Tier, string> = {
  widely: 'success',
  newly: 'info',
  polyfill: 'accent',
  soon: 'warning',
  enhancement: 'neutral',
  avoid: 'danger',
}
const key = computed<Tier>(() => (props.tier in tiers ? (props.tier as Tier) : 'widely'))
const info = computed(() => tiers[key.value])
</script>

<template>
  <span class="badge tier-badge" :data-tone="tones[key]" :data-tier="key">
    <span class="tier-badge-emoji" aria-hidden="true">{{ info.emoji }}</span>
    <span>{{ short ? info.label.split(' ')[0] : info.label }}</span>
  </span>
</template>
