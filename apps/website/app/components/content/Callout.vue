<script setup lang="ts">
// ::callout{tone="warning" title="…"} — a note beside the text, on the design system's callout.
// Tones: info (default), tip, success, warning, danger.
import type { IconName } from '~/utils/icons'

const props = withDefaults(defineProps<{ tone?: string; title?: string }>(), { tone: 'info', title: undefined })

const tones: Record<string, { tone: string; icon: IconName }> = {
  info: { tone: 'info', icon: 'info' },
  tip: { tone: 'accent', icon: 'tip' },
  success: { tone: 'success', icon: 'success' },
  warning: { tone: 'warning', icon: 'warning' },
  danger: { tone: 'danger', icon: 'danger' },
}
const style = computed(() => tones[props.tone] ?? tones.info!)
</script>

<template>
  <aside class="callout prose-callout" :data-tone="style.tone" role="note">
    <SiteIcon :name="style.icon" />
    <strong v-if="title">{{ title }}</strong>
    <div class="prose-callout-body"><slot /></div>
  </aside>
</template>
