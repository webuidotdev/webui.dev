<script setup lang="ts">
// Decorative by default: the control that holds an icon carries the accessible name.
import { icons, marks, type IconName } from '~/utils/icons'

const props = defineProps<{ name: IconName; size?: string; label?: string }>()
const shape = computed(() =>
  props.name in marks
    ? { ...marks[props.name as keyof typeof marks], filled: true }
    : { viewBox: '0 0 24 24', d: icons[props.name as keyof typeof icons], filled: false },
)
</script>

<template>
  <svg
    class="icon"
    :viewBox="shape.viewBox"
    :fill="shape.filled ? 'currentColor' : 'none'"
    :stroke="shape.filled ? 'none' : 'currentColor'"
    stroke-width="1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
    :style="size ? { inlineSize: size, blockSize: size } : undefined"
    :aria-hidden="label ? undefined : 'true'"
    :role="label ? 'img' : undefined"
    :aria-label="label"
    focusable="false"
  >
    <path :d="shape.d" />
  </svg>
</template>
