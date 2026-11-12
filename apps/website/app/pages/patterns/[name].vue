<script setup lang="ts">
// A pattern's page: generated from registry/items/<name>, or content/patterns/<name>.md.
const route = useRoute()
const { data: page } = await useAsyncData(`pattern:${route.path}`, () => queryCollection('patterns').path(route.path).first())
// The server renders the error page for any error; in the browser only a fatal one replaces the
// page. Not fatal on the server, so a missing URL isn't logged as a crash.
if (!page.value) throw createError({ statusCode: 404, statusMessage: 'Pattern not found', fatal: import.meta.client })

const markdown = usePageMarkdown()
const toc = computed(() => page.value?.body?.toc?.links ?? [])
const config = useRuntimeConfig()
useSeoMeta({
  title: `${page.value.title} pattern`,
  description: page.value.description,
  ogTitle: `${page.value.title} · webui.dev patterns`,
  ogDescription: page.value.description,
  ogUrl: `${config.public.site.url}${route.path}`,
})
defineOgImage('Page', { title: page.value.title, description: page.value.description, section: 'Patterns' }, { alt: `${page.value.title} · webui.dev` })
useHead({ link: [{ rel: 'canonical', href: `${config.public.site.url}${route.path}` }] })
</script>

<template>
  <div v-if="page" class="doc" data-toc>
    <article class="doc-article">
      <SitePageHeader eyebrow="Pattern" :title="page.title" :description="page.description" :markdown="markdown">
        <span v-for="category in page.categories" :key="category" class="badge">{{ category }}</span>
        <span class="badge" :data-tone="page.status === 'stable' ? 'success' : 'warning'">{{ page.status === 'stable' ? 'Stable' : 'Experimental' }}</span>
        <code class="page-command">npx webui.dev add {{ page.pattern }}</code>
      </SitePageHeader>
      <ContentRenderer :value="page" class="prose" />
      <WhenToUse kind="pattern" :id="String(route.params.name)" class="prose" />
      <SitePageFooter :title="page.title" />
      <SitePrevNext />
    </article>
    <aside v-if="toc.length" class="doc-aside">
      <SiteToc :links="toc" />
    </aside>
  </div>
</template>
