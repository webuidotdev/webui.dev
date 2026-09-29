<script setup lang="ts">
// :pattern-card{name="alert-dialog"} — a pattern with a live preview, linking to its page.
const props = withDefaults(defineProps<{ name: string; level?: 2 | 3 | '2' | '3' }>(), { level: 3 })

const { data: pattern } = await useAsyncData(`pattern-card:${props.name}`, () =>
  queryCollection('patterns').where('pattern', '=', props.name).select('path', 'title', 'description', 'categories', 'status', 'pattern').first(),
)
</script>

<template>
  <article v-if="pattern" class="pattern-card">
    <DemoPreview :name="pattern.pattern" />
    <div class="pattern-card-body">
      <component :is="`h${level}`" class="pattern-card-title">
        <NuxtLink :to="pattern.path">{{ pattern.title }}</NuxtLink>
      </component>
      <p class="pattern-card-description">{{ pattern.description }}</p>
      <p class="pattern-card-meta">
        <span v-for="category in pattern.categories" :key="category" class="badge" data-size="sm">{{ category }}</span>
      </p>
    </div>
  </article>
</template>
