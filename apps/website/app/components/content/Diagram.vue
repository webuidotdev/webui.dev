<script setup lang="ts">
// A diagram drawn at build time from a ```mermaid block (shared/diagrams.ts). The SVG is the
// default slot; the source stays readable below it, which is also the diagram's text
// alternative for people who don't see it.
const props = defineProps<{ source: string; title?: string }>()
const id = useId()
const label = computed(() => props.title ?? 'Diagram')
</script>

<template>
  <figure class="diagram" :aria-labelledby="`${id}-caption`">
    <div class="diagram-canvas" role="img" :aria-label="label" :aria-describedby="`${id}-source`">
      <slot />
    </div>
    <figcaption :id="`${id}-caption`" class="diagram-caption">
      <span v-if="title">{{ title }}</span>
      <details class="diagram-details">
        <summary>Source</summary>
        <pre :id="`${id}-source`" class="diagram-source" tabindex="0" translate="no"><code>{{ source }}</code></pre>
      </details>
    </figcaption>
  </figure>
</template>
