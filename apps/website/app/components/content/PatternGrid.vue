<script setup lang="ts">
// ::pattern-grid{category="forms" limit="6"} — pattern cards from the patterns collection.
// `level` sets the heading level of each card: 3 under a section heading, 2 right under the page title.
const props = withDefaults(defineProps<{ category?: string; limit?: string | number; level?: 2 | 3 | '2' | '3' }>(), {
  category: undefined,
  limit: undefined,
  level: 3,
})

const { data: patterns } = await useAsyncData(
  `pattern-grid:${props.category ?? 'all'}:${props.limit ?? ''}`,
  async () => {
    const all = await queryCollection('patterns').select('pattern', 'title', 'categories').order('title', 'ASC').all()
    const matching = props.category ? all.filter((entry) => (entry.categories as string[]).includes(props.category!)) : all
    return props.limit ? matching.slice(0, Number(props.limit)) : matching
  },
  { default: () => [] },
)
</script>

<template>
  <div v-if="patterns.length" class="pattern-grid">
    <PatternCard v-for="entry in patterns" :key="entry.pattern" :name="entry.pattern" :level="level" />
  </div>
  <p v-else class="pattern-grid-empty">No patterns yet{{ category ? ` in ${category}` : '' }}.</p>
</template>
