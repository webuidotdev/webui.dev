<script setup lang="ts">
// Every pattern in the registry, then what ships next.
// Planned patterns from the one roadmap (tooling/roadmap.ts).
const upcoming = computed(() => roadmap.filter((item) => item.kind === 'pattern' && (item.status === 'next' || item.status === 'later')))

useSeoMeta({
  title: 'Patterns',
  description: 'Recipes that compose native HTML, the design system and elements into real interfaces. Copy them into your project with the CLI.',
})
</script>

<template>
  <div class="doc">
    <article class="doc-article doc-wide">
      <SitePageHeader
        title="Patterns"
        description="Recipes that compose native HTML, the design system and elements into real interfaces. Copy one into your project and make it yours."
      />
      <div class="prose">
        <p>
          A pattern is plain HTML and CSS, sometimes with a few lines of script. The CLI copies its files next to your code, so there is
          no package to update and nothing to override:
        </p>
      </div>
      <p class="index-command"><code>npx webui.dev add &lt;pattern&gt;</code></p>

      <PatternGrid level="2" />

      <section v-if="upcoming.length" class="index-section" aria-labelledby="patterns-next">
        <h2 id="patterns-next">Coming next</h2>
        <p class="index-section-lead">These build on the first elements.</p>
        <ul role="list" class="roadmap-list">
          <li v-for="pattern in upcoming" :key="pattern.id">
            <NuxtLink :to="`/roadmap#${pattern.id}`"><strong>{{ pattern.title }}</strong></NuxtLink>
            <p>{{ pattern.summary }}</p>
          </li>
        </ul>
      </section>
    </article>
  </div>
</template>
