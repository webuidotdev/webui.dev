<script setup lang="ts">
// The end of a page: when its source last changed, a link to edit it (or to the file it's
// generated from) and a prefilled issue for reporting a problem. No tracking.
const props = defineProps<{ title: string }>()
const route = useRoute()
const config = useAppConfig()
const site = useRuntimeConfig().public.site.url
const { data: source } = await useFetch(() => `/api/source${route.path}`, { key: `source:${route.path}` })

// UTC, so the server and the browser print the same day.
const updated = computed(() => {
  const date = source.value?.updated
  return date ? { iso: date, text: new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date)) } : undefined
})
const repository = config.site.repository
const editHref = computed(() => source.value && `${repository}/${source.value.editable ? 'edit' : 'blob'}/main/${source.value.file}`)
const issueHref = computed(() => {
  const query = new URLSearchParams({ title: `Docs: ${props.title}`, body: `Page: ${site}${route.path}\n\nWhat is wrong or missing?\n` })
  return `${repository}/issues/new?${query}`
})
</script>

<template>
  <footer class="page-footer">
    <p v-if="updated" class="page-updated">Last updated <time :datetime="updated.iso">{{ updated.text }}</time></p>
    <ul class="page-footer-links" role="list">
      <li v-if="editHref">
        <a :href="editHref"><SiteIcon name="pencil" />{{ source?.editable ? 'Edit this page' : 'View the source' }}</a>
      </li>
      <li>
        <a :href="issueHref"><SiteIcon name="flag" />Report a problem</a>
      </li>
    </ul>
  </footer>
</template>
