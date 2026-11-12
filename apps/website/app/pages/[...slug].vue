<script setup lang="ts">
// Guides, design system and reference pages from the docs collection.
const route = useRoute()
const { data: page } = await useAsyncData(`docs:${route.path}`, () => queryCollection('docs').path(route.path).first())
// The server renders the error page for any error; in the browser only a fatal one replaces the
// page. Not fatal on the server, so a missing URL isn't logged as a crash.
if (!page.value) throw createError({ statusCode: 404, statusMessage: 'Page not found', fatal: import.meta.client })

const { data: groups } = await useSiteNavigation()
// The sidebar group, unless the page is the group's own landing page ("Guides" in "Guides").
const eyebrow = computed(() => {
  const group = groups.value.find((entry) => entry.sections.some((section) => section.items.some((item) => item.path === route.path)))?.title
  return group === page.value?.title ? undefined : group
})
const markdown = usePageMarkdown()
const toc = computed(() => (page.value?.toc === false ? [] : (page.value?.body?.toc?.links ?? [])))

const config = useRuntimeConfig()
useSeoMeta({
  title: page.value.title,
  description: page.value.description,
  ogTitle: `${page.value.title} · webui.dev`,
  ogDescription: page.value.description,
  ogUrl: `${config.public.site.url}${route.path}`,
})
defineOgImage('Page', { title: page.value.title, description: page.value.description, section: eyebrow.value ?? '' }, { alt: `${page.value.title} · webui.dev` })
useHead({ link: [{ rel: 'canonical', href: `${config.public.site.url}${route.path}` }] })
</script>

<template>
  <div v-if="page" class="doc" :data-toc="toc.length ? '' : undefined">
    <article class="doc-article">
      <SitePageHeader :eyebrow="eyebrow" :title="page.title" :description="page.description" :markdown="markdown" />
      <SiteToc v-if="toc.length > 2" :links="toc" inline />
      <ContentRenderer :value="page" class="prose" />
      <SitePageFooter :title="page.title" />
      <SitePrevNext />
    </article>
    <aside v-if="toc.length" class="doc-aside">
      <SiteToc :links="toc" />
    </aside>
  </div>
</template>
