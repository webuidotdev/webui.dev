<script setup lang="ts">
const pages = [
  { path: '/', title: 'Home', summary: 'Notes on building calm, fast websites with the platform.' },
  { path: '/about', title: 'About this site', summary: 'What the starter includes and how to make it yours.' },
]

useSeoMeta({
  title: 'Search · Example',
  description: 'Search every page of the site.',
  ogTitle: 'Search · Example',
  ogDescription: 'Search every page of the site.',
  ogUrl: 'https://example.com/search',
  robots: 'noindex',
})
useHead({ link: [{ rel: 'canonical', href: 'https://example.com/search' }] })

// The query is read after hydration, so the prerendered page (every page listed) and the first client render agree.
const route = useRoute()
const query = ref('')
onMounted(() => watchEffect(() => {
  query.value = String(route.query.q ?? '').trim()
}))

const results = computed(() => {
  const words = query.value.toLowerCase().split(/\s+/).filter(Boolean)
  return pages.filter(page => words.every(word => `${page.title} ${page.summary}`.toLowerCase().includes(word)))
})

const plural = new Intl.PluralRules('en')
const status = computed(() => {
  if (!query.value) return 'Every page of the site.'
  const count = results.value.length
  if (count === 0) return `No page matches “${query.value}”.`
  return `${count} ${plural.select(count) === 'one' ? 'page matches' : 'pages match'} “${query.value}”.`
})
</script>

<template>
  <main id="main" class="site-main" tabindex="-1">
    <h1>Search</h1>
    <p class="search-status" role="status">{{ status }}</p>
    <ul class="search-results" role="list">
      <li v-for="page in results" :key="page.path">
        <NuxtLink :to="page.path">{{ page.title }}</NuxtLink>
        <p>{{ page.summary }}</p>
      </li>
    </ul>
  </main>
</template>
