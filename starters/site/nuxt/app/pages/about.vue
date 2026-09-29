<script setup lang="ts">
useSeoMeta({
  title: 'About this site · Example',
  description: 'What the starter includes and how to make it yours.',
  ogTitle: 'About this site · Example',
  ogDescription: 'What the starter includes and how to make it yours.',
  ogUrl: 'https://example.com/about',
})
useHead({ link: [{ rel: 'canonical', href: 'https://example.com/about' }] })
</script>

<template>
  <main id="main" class="site-main" tabindex="-1">
    <article class="prose">
      <h1>About this site</h1>
      <p class="lead">A content site starter on the latest recommended HTML boilerplate and a CSS design system.</p>

      <h2>What is inside</h2>
      <ul>
        <li>Landmarks and a skip link, so keyboard and screen reader users reach the content first.</li>
        <li>Pages that prerender when you point at a link and cross-fade into each other.</li>
        <li>A color scheme that follows your device, and a toggle that remembers your choice without a flash.</li>
        <li>Icons, a web app manifest, a sitemap and security headers, ready for production.</li>
      </ul>

      <h2>Writing</h2>
      <p>Prose keeps a comfortable line length, balanced headings and readable <NuxtLink to="/search">links</NuxtLink>. Inline <code>code</code> matches the size of the text around it.</p>
      <blockquote>
        <p>Good defaults over options.</p>
      </blockquote>
      <p>Add recipes from the registry when a page needs more than prose:</p>
      <pre tabindex="0"><code>npx webui.dev add alert-dialog</code></pre>

      <h2>Make it yours</h2>
      <ol>
        <li>Replace “Example” and the example.com addresses.</li>
        <li>Swap the icons and the social image.</li>
        <li>Set your security contact in <code>/.well-known/security.txt</code>.</li>
      </ol>
    </article>
  </main>
</template>
