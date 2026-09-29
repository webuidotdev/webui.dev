<script setup lang="ts">
// :link-card{title="Install" to="/getting-started/installation" description="…" icon="package"}
import type { IconName } from '~/utils/icons'

defineProps<{ title: string; to: string; description?: string; icon?: IconName }>()
</script>

<template>
  <article class="link-card">
    <SiteIcon v-if="icon" :name="icon" class="link-card-icon" />
    <p class="link-card-title">
      <NuxtLink :to="to">{{ title }}</NuxtLink>
    </p>
    <p v-if="description" class="link-card-description">{{ description }}</p>
  </article>
</template>
