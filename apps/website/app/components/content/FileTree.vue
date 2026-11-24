<script setup lang="ts">
// ::file-tree: a nested Markdown list drawn as folders and files. An item with a nested list is a
// folder; the rest are files. Write folders with a trailing slash so the Markdown reads the same.
</script>

<template>
  <div class="file-tree" translate="no">
    <slot />
  </div>
</template>
