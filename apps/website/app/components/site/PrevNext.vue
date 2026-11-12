<script setup lang="ts">
// The previous and next pages in sidebar order.
import { flattenNavigation } from '#shared/navigation'

const route = useRoute()
const { data: groups } = await useSiteNavigation()

const items = computed(() => flattenNavigation(groups.value ?? []))
const index = computed(() => items.value.findIndex((item) => item.path === route.path))
const previous = computed(() => (index.value > 0 ? items.value[index.value - 1] : undefined))
const next = computed(() => (index.value >= 0 ? items.value[index.value + 1] : undefined))
</script>

<template>
  <nav v-if="previous || next" class="prev-next" aria-label="Previous and next pages">
    <NuxtLink v-if="previous" :to="previous.path" class="prev-next-link" rel="prev">
      <span class="prev-next-label"><SiteIcon name="arrow-left" /> Previous</span>
      <span class="prev-next-title">{{ previous.fullTitle ?? previous.title }}</span>
    </NuxtLink>
    <NuxtLink v-if="next" :to="next.path" class="prev-next-link" data-next rel="next">
      <span class="prev-next-label">Next <SiteIcon name="arrow-right" /></span>
      <span class="prev-next-title">{{ next.fullTitle ?? next.title }}</span>
    </NuxtLink>
  </nav>
</template>
