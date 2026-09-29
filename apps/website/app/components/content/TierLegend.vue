<script setup lang="ts">
// ::tier-legend — every support tier with what it means.
import { tierOrder, tiers } from '#shared/tiers'
</script>

<template>
  <dl class="tier-legend">
    <div v-for="tier in tierOrder" :key="tier" class="tier-legend-item">
      <dt><TierBadge :tier="tier" /></dt>
      <dd>{{ tiers[tier].description }}</dd>
    </div>
  </dl>
</template>
