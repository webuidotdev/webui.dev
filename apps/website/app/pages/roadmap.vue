<script setup lang="ts">
// Everything planned and not built yet, from the one list (tooling/roadmap.ts) that also feeds
// docs/roadmap.md and the "Planned" chips of the method. Filters keep their state in the URL.
const route = useRoute()
const router = useRouter()

const statuses = [
  { id: 'next', title: 'Next', lead: 'Builds directly on the first release.' },
  { id: 'later', title: 'Later', lead: 'Large widgets and the business side.' },
  { id: 'watching', title: 'Waiting for the platform', lead: 'Features we will adopt once browsers ship them; each names what to use today.' },
] as const

const areas = computed(() => [...new Set(roadmap.map((item) => item.area))].toSorted())
const area = computed({
  get: () => (typeof route.query.area === 'string' ? route.query.area : ''),
  set: (value: string) => router.replace({ query: value ? { area: value } : {} }),
})
const areaLabels: Record<string, string> = {
  thinking: 'Method',
  library: 'Library',
  css: 'CSS',
  patterns: 'Patterns',
  site: 'Website',
  apps: 'Apps',
  tooling: 'Tooling',
  business: 'Business',
  platform: 'Platform',
}

const groups = computed(() =>
  statuses
    .map((status) => ({ ...status, items: roadmap.filter((item) => item.status === status.id && (!area.value || item.area === area.value)) }))
    .filter((group) => group.items.length),
)

useSeoMeta({
  title: 'Roadmap',
  description: 'What comes after the first release: lessons and choosers, more elements and patterns, showcase apps, and the platform features we are waiting for.',
})
</script>

<template>
  <div class="doc">
    <article class="doc-article doc-wide">
      <SitePageHeader title="Roadmap" description="What comes after the first release, and the platform features we are waiting for. Everything here is planned, not promised: each item says what to use today." />

      <fieldset class="chips" aria-describedby="roadmap-count">
        <legend>Area</legend>
        <label class="chip"><input v-model="area" type="radio" name="area" value=""> All</label>
        <label v-for="id in areas" :key="id" class="chip"><input v-model="area" type="radio" name="area" :value="id"> {{ areaLabels[id] ?? id }}</label>
      </fieldset>
      <p id="roadmap-count" class="index-section-lead" aria-live="polite">{{ groups.reduce((sum, group) => sum + group.items.length, 0) }} items</p>

      <section v-for="group in groups" :key="group.id" class="index-section" :aria-labelledby="`roadmap-${group.id}`">
        <h2 :id="`roadmap-${group.id}`">{{ group.title }}</h2>
        <p class="index-section-lead">{{ group.lead }}</p>
        <ul role="list" class="list" data-variant="inset">
          <li v-for="item in group.items" :id="item.id" :key="item.id" class="roadmap-item">
            <span data-part="label">
              {{ item.title }}
              <small>{{ item.summary }}</small>
              <small v-if="item.fallback?.length" class="roadmap-fallback">
                Today:
                <template v-for="(ref, index) in item.fallback" :key="`${ref.kind}:${ref.id}`">
                  <span v-if="index">, </span>
                  <NuxtLink v-if="hrefOf(ref)" :to="hrefOf(ref)">{{ labelOf(ref) }}</NuxtLink>
                  <span v-else>{{ labelOf(ref) }}</span>
                </template>
              </small>
            </span>
            <span data-part="value" class="roadmap-tags">
              <span v-if="item.level" class="badge">{{ item.level }}</span>
              <NuxtLink v-if="item.job" :to="`/method/jobs#${item.job}`" class="badge">{{ item.job }}</NuxtLink>
              <a v-for="id in item.platform ?? []" :key="id" :href="`https://webstatus.dev/features/${id}`" class="badge" data-tone="info">{{ id }}</a>
            </span>
          </li>
        </ul>
      </section>
    </article>
  </div>
</template>

<style scoped>
#roadmap-count {
  margin-block-start: var(--space-3);
}

.roadmap-item {
  align-items: start;
}

.roadmap-item:target {
  background-color: var(--color-accent-subtle-bg);
}

.roadmap-fallback {
  color: var(--color-text-secondary);
}

.roadmap-tags {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--space-1);
  max-inline-size: 40%;
}
</style>
