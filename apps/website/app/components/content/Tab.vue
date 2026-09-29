<script setup lang="ts">
// One panel of ::tabs when it isn't a code block: ::tab{label="CDN"} … ::
defineProps<{ label?: string }>()
</script>

<template>
  <div class="tab-content"><slot /></div>
</template>
