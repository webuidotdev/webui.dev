<script setup lang="ts">
// Markdown tables scroll sideways on narrow screens, in a region named by their section's heading.
</script>

<template>
  <SiteScrollRegion class="prose-table">
    <table><slot /></table>
  </SiteScrollRegion>
</template>
