<script setup lang="ts">
// The flagship elements live, then every element page grouped by category, then what ships next.
import { elementCategories } from '#shared/navigation'

const { data: elements } = await useAsyncData('elements-index', () =>
  queryCollection('elements').select('path', 'title', 'description', 'tag', 'category', 'status').all(),
  { default: () => [] },
)

const categories = computed(() => {
  const names = [...new Set(elements.value.map((element) => element.category || 'Other'))].toSorted(
    (a, b) => (elementCategories.indexOf(a) + 1 || 99) - (elementCategories.indexOf(b) + 1 || 99) || a.localeCompare(b),
  )
  return names.map((name) => ({
    name,
    elements: elements.value.filter((element) => (element.category || 'Other') === name).toSorted((a, b) => a.tag.localeCompare(b.tag)),
  }))
})

const statusTitles = { next: 'Next', later: 'Later', watching: 'Waiting for the platform' } as const
// Planned elements from the one roadmap (tooling/roadmap.ts), by status.
const upcoming = computed(() =>
  (['next', 'later'] as const)
    .map((status) => ({
      id: status,
      title: statusTitles[status],
      elements: roadmap.filter((item) => item.status === status && (item.kind === 'element' || item.kind === 'capability')),
    }))
    .filter((release) => release.elements.length),
)

useSeoMeta({
  title: 'Elements',
  description: 'Headless custom elements that add behavior, accessibility and gestures to the HTML you write.',
})
</script>

<template>
  <div class="doc">
    <article class="doc-article doc-wide">
      <SitePageHeader
        title="Elements"
        description="Headless custom elements that add behavior, accessibility and gestures to the HTML you write. They work in plain HTML and in every framework, and look like the design system until you restyle them."
      />
      <div class="prose">
        <p>
          Each element enhances native markup you keep control of: a <code>&lt;dialog&gt;</code>, a <code>&lt;select&gt;</code>, a list or a
          scroller. Load them all lazily with the autoloader, or one at a time from <code>webui.dev/&lt;tag&gt;</code>. Read
          <NuxtLink to="/guides/headless-and-styling">Headless and styling</NuxtLink> for how states, parts and skins work.
        </p>
      </div>

      <section v-if="elements.length" class="index-section" aria-labelledby="elements-live">
        <h2 id="elements-live">Try the flagships</h2>
        <p class="index-section-lead">The real elements with the design system, running the first demo from each page. Open the comments and drag the sheet, reorder the list, search for an airport.</p>
        <ElementShowcase />
      </section>

      <section v-for="category in categories" :key="category.name" class="index-section" :aria-labelledby="`category-${category.name}`">
        <h2 :id="`category-${category.name}`">{{ category.name }}</h2>
        <div class="element-grid">
          <article v-for="element in category.elements" :key="element.tag" class="element-card">
            <h3 class="element-card-title">
              <NuxtLink :to="element.path"><code>&lt;{{ element.tag }}&gt;</code></NuxtLink>
            </h3>
            <p class="element-card-name">{{ element.title }}</p>
            <p class="element-card-description">{{ element.description }}</p>
            <span v-if="element.status !== 'stable'" class="badge" data-size="sm" data-tone="warning">Experimental</span>
          </article>
        </div>
      </section>

      <section v-if="!elements.length" class="empty-state index-empty" data-variant="outline" aria-labelledby="elements-empty">
        <SiteIcon name="package" />
        <h2 id="elements-empty">No element pages to show</h2>
        <p>
          Element pages come from the Custom Elements Manifest. Run <code>pnpm metadata</code> to generate it, then reload. Meanwhile,
          the CSS components work without any script.
        </p>
        <NuxtLink to="/design-system/components" data-variant="solid">See the CSS components</NuxtLink>
      </section>

      <section v-if="upcoming.length" class="index-section" aria-labelledby="coming-next">
        <h2 id="coming-next">Coming next</h2>
        <div v-for="release in upcoming" :key="release.id" class="roadmap-release">
          <h3>{{ release.title }}</h3>
          <ul role="list" class="roadmap-list">
            <li v-for="element in release.elements" :key="element.id" :id="element.id">
              <NuxtLink :to="`/roadmap#${element.id}`"><strong>{{ element.title }}</strong></NuxtLink>
              <span v-if="element.kind === 'capability'" class="roadmap-category">Capability</span>
              <p>{{ element.summary }}</p>
            </li>
          </ul>
        </div>
      </section>
    </article>
  </div>
</template>
