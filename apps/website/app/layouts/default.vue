<script setup lang="ts">
// Documentation pages: header, the navigation (a drawer below 64rem), the page, and the footer.
</script>

<template>
  <div class="site">
    <a href="#main" class="skip-link">Skip to content</a>
    <SiteHeader drawer="docs" />
    <div class="docs-layout">
      <SiteSidebar />
      <main id="main" tabindex="-1" class="docs-main">
        <slot />
      </main>
    </div>
    <SiteFooter />
    <SiteSearch />
    <SiteLinkPreview />
  </div>
</template>
