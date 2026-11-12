<script setup lang="ts">
// An element's page (docs/contracts/element-api.md §10): content/elements/<tag>.md.
const route = useRoute()
const { data: page } = await useAsyncData(`element:${route.path}`, () => queryCollection('elements').path(route.path).first())
// The server renders the error page for any error; in the browser only a fatal one replaces the
// page. Not fatal on the server, so a missing URL isn't logged as a crash.
if (!page.value) throw createError({ statusCode: 404, statusMessage: 'Element not found', fatal: import.meta.client })

const markdown = usePageMarkdown()
const toc = computed(() => page.value?.body?.toc?.links ?? [])
const config = useRuntimeConfig()
useSeoMeta({
  title: `<${page.value.tag}>`,
  description: page.value.description,
  ogTitle: `${page.value.title} (<${page.value.tag}>) · webui.dev`,
  ogDescription: page.value.description,
  ogUrl: `${config.public.site.url}${route.path}`,
})
defineOgImage('Page', { title: `<${page.value.tag}>`, description: page.value.description, section: 'Elements' }, { alt: `<${page.value.tag}> · webui.dev` })
useHead({ link: [{ rel: 'canonical', href: `${config.public.site.url}${route.path}` }] })
provideElementKnobs(page.value.tag)
</script>

<template>
  <div v-if="page" class="doc" data-toc>
    <article class="doc-article">
      <SitePageHeader :eyebrow="page.category" :title="page.title" :description="page.description" :markdown="markdown">
        <code class="page-tag">&lt;{{ page.tag }}&gt;</code>
        <span class="badge" :data-tone="page.status === 'stable' ? 'success' : 'warning'">{{ page.status === 'stable' ? 'Stable' : 'Experimental' }}</span>
        <span v-if="page.wave" class="badge">{{ page.wave }}</span>
        <a v-if="page.apg" :href="page.apg" class="page-meta-link">ARIA pattern</a>
      </SitePageHeader>
      <SiteToc v-if="toc.length > 2" :links="toc" inline />
      <ContentRenderer :value="page" class="prose" />
      <WhenToUse kind="element" :id="page.tag" class="prose" />
      <SitePageFooter :title="page.title" />
      <SitePrevNext />
    </article>
    <aside v-if="toc.length" class="doc-aside">
      <SiteToc :links="toc" />
    </aside>
  </div>
</template>
