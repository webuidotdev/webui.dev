<script setup lang="ts">
useSeoMeta({
  title: 'Example',
  description: 'A page on the recommended HTML boilerplate.',
  ogTitle: 'Example',
  ogDescription: 'A page on the recommended HTML boilerplate.',
  ogUrl: 'https://example.com/',
})
useHead({ link: [{ rel: 'canonical', href: 'https://example.com/' }] })
</script>

<template>
  <main id="main">
    <h1>Hello</h1>
    <p>This page is the boilerplate and nothing more: an ordered head, a color scheme that follows your device without a flash, icons, a web app manifest and security headers.</p>
    <p>Start editing <code>app/pages/index.vue</code> and <code>app/assets/css/styles.css</code>. The README explains every file.</p>
  </main>
</template>
