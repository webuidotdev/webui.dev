<script setup lang="ts">
// A box that scrolls sideways when its content is wider than the column, for tables. Only then is
// it a region in the tab order, so keyboard users can scroll it, named by `label` or by the heading
// of its section.
defineProps<{ label?: string }>()

const box = useTemplateRef<HTMLElement>('box')
const overflowing = useOverflow(box)
const heading = useSectionHeading(box)
</script>

<template>
  <div
    ref="box"
    class="table-scroll"
    :tabindex="overflowing ? 0 : undefined"
    :role="overflowing ? 'region' : undefined"
    :aria-labelledby="overflowing && !label ? heading : undefined"
    :aria-label="overflowing && (label || !heading) ? (label ?? 'Table') : undefined"
  >
    <slot />
  </div>
</template>
