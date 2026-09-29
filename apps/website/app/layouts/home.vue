<script setup lang="ts">
// The home page: no sidebar; the navigation drawer stays available on phones.
</script>

<template>
  <div class="site">
    <a href="#main" class="skip-link">Skip to content</a>
    <SiteHeader drawer="home" />
    <SiteSidebar class="site-nav-drawer-only" />
    <main id="main" tabindex="-1" class="home-main">
      <slot />
    </main>
    <SiteFooter />
    <SiteSearch />
  </div>
</template>
