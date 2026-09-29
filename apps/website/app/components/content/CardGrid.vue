<script setup lang="ts">
// ::card-grid — a grid of :link-card links. Paragraphs Markdown puts around inline cards are
// unwrapped, so each card is a grid item.
</script>

<template>
  <div class="card-grid"><MDCSlot :use="$slots.default" unwrap="p" /></div>
</template>
