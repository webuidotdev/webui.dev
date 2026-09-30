<script setup lang="ts">
// ::element-showcase{level="3"} — the flagship elements, live: the first demo of each element's
// page, running in a frame, with a link to the page. `limit` shows fewer; `level` sets the
// heading level of each tile.
import { firstDemo, flagshipElements } from '#shared/showcase'

const props = withDefaults(defineProps<{ limit?: string | number; level?: 2 | 3 | '2' | '3' }>(), { limit: undefined, level: 3 })

const { data: tiles } = await useAsyncData(
  `element-showcase:${props.limit ?? ''}`,
  async () => {
    const tags: string[] = [...flagshipElements].slice(0, props.limit ? Number(props.limit) : undefined)
    const pages = await queryCollection('elements').where('tag', 'IN', tags).select('path', 'title', 'description', 'tag', 'body').all()
    // Only what the tiles need goes into the payload, not the page bodies.
    return tags.flatMap((tag) => {
      const page = pages.find((entry) => entry.tag === tag)
      const demo = page ? firstDemo(page.body) : undefined
      return page && demo ? [{ tag, path: page.path, title: page.title, description: page.description, demo }] : []
    })
  },
  { default: () => [] },
)
</script>

<template>
  <div v-if="tiles.length" class="showcase">
    <article v-for="tile in tiles" :key="tile.tag" class="showcase-tile" :aria-labelledby="`showcase-${tile.tag}`">
      <DemoFrame :files="tile.demo.files" :title="tile.demo.title ?? tile.title" :center="tile.demo.center" :padding="tile.demo.padding" :device="tile.demo.device" />
      <div class="showcase-body">
        <component :is="`h${level}`" :id="`showcase-${tile.tag}`" class="showcase-title">
          <NuxtLink :to="tile.path"><code>&lt;{{ tile.tag }}&gt;</code></NuxtLink>
        </component>
        <p class="showcase-description">{{ tile.description }}</p>
      </div>
    </article>
  </div>
</template>
