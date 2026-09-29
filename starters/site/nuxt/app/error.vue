<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const notFound = computed(() => props.error.statusCode === 404)

useSeoMeta({
  title: () => `${notFound.value ? 'Page not found' : 'Something went wrong'} · Example`,
  description: 'This page does not exist.',
  robots: 'noindex',
})
</script>

<template>
  <NuxtLayout>
    <main id="main" class="site-main" tabindex="-1">
      <h1>{{ notFound ? 'Page not found' : 'Something went wrong' }}</h1>
      <p>{{ notFound ? 'The page you asked for does not exist or has moved.' : 'Try again in a moment.' }}</p>
      <p><a href="/" @click.prevent="clearError({ redirect: '/' })">Go to the home page</a></p>
    </main>
  </NuxtLayout>
</template>
