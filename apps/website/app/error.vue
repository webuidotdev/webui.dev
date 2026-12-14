<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const missing = computed(() => props.error.statusCode === 404)

useSeoMeta({
  title: missing.value ? 'Page not found' : 'Something went wrong',
  robots: 'noindex',
})
</script>

<template>
  <NuxtLayout name="default">
    <div class="error-page">
      <SitePageHeader
        :eyebrow="missing ? '404' : `Error ${error.statusCode}`"
        :title="missing ? 'This page doesn’t exist' : 'Something went wrong'"
        :description="
          missing
            ? 'The link may be out of date, or the page moved. Search the docs or start from one of these.'
            : 'Reload the page to try again. If it keeps happening, report it on GitHub.'
        "
      />
      <div class="error-actions cluster">
        <NuxtLink to="/getting-started" class="solid">Get started</NuxtLink>
        <button type="button" commandfor="search" command="show-modal">Search the docs</button>
        <NuxtLink to="/" class="ghost">Go home</NuxtLink>
      </div>
    </div>
  </NuxtLayout>
</template>
