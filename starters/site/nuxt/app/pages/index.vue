<script setup lang="ts">
useSeoMeta({
  title: 'Example',
  description: 'Notes on building calm, fast websites with the platform.',
  ogTitle: 'Example',
  ogDescription: 'Notes on building calm, fast websites with the platform.',
  ogUrl: 'https://example.com/',
})
useHead({ link: [{ rel: 'canonical', href: 'https://example.com/' }] })
</script>

<template>
  <main id="main" class="site-main" tabindex="-1">
    <section class="intro">
      <h1>Example</h1>
      <p class="lead">Notes on building calm, fast websites with the platform: semantic HTML, modern CSS and just enough JavaScript.</p>
    </section>

    <section class="section">
      <h2>Start here</h2>
      <ul class="card-list" role="list">
        <li class="card">
          <h3><NuxtLink to="/about">About this site</NuxtLink></h3>
          <p>What the starter includes and how to make it yours.</p>
        </li>
        <li class="card">
          <h3><NuxtLink to="/search">Search</NuxtLink></h3>
          <p>Find any page by its title or summary.</p>
        </li>
      </ul>
    </section>
  </main>
</template>
