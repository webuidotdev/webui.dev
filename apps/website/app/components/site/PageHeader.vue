<script setup lang="ts">
// The top of a page: its section, title, lead, optional badges, and the page as Markdown.
defineProps<{ eyebrow?: string; title: string; description?: string; markdown?: string }>()
</script>

<template>
  <header class="page-header">
    <div v-if="eyebrow || markdown" class="page-top">
      <p v-if="eyebrow" class="page-eyebrow">{{ eyebrow }}</p>
      <div v-if="markdown" class="page-actions">
        <SiteCopyButton :from="markdown" text="Copy page" />
        <a :href="markdown" class="page-markdown" data-variant="ghost" data-size="sm" data-icon-only aria-label="View as Markdown" data-hint="View as Markdown">
          <SiteIcon name="document" />
        </a>
      </div>
    </div>
    <h1>
      <slot name="title">{{ title }}</slot>
    </h1>
    <p v-if="description" class="page-lead">{{ description }}</p>
    <div v-if="$slots.default" class="page-meta">
      <slot />
    </div>
  </header>
</template>
