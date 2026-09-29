<script setup lang="ts">
// The top of a page: its section, title, lead and optional badges.
defineProps<{ eyebrow?: string; title: string; description?: string }>()
</script>

<template>
  <header class="page-header">
    <p v-if="eyebrow" class="page-eyebrow">{{ eyebrow }}</p>
    <h1>
      <slot name="title">{{ title }}</slot>
    </h1>
    <p v-if="description" class="page-lead">{{ description }}</p>
    <div v-if="$slots.default" class="page-meta">
      <slot />
    </div>
  </header>
</template>
