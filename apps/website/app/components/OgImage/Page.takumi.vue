<script setup lang="ts">
// The social card of a docs, element or pattern page, rendered once at build time
// (nuxt-og-image with zeroRuntime, Takumi). Colors are the light scheme's tokens as hex: the
// renderer reads neither the site's CSS nor oklch().
const { title = 'webui.dev', description = '', section = '' } = defineProps<{ title?: string; description?: string; section?: string }>()
const colors = { page: '#f9fafd', text: '#17181f', secondary: '#5c5f6e', accent: '#3d5ad6', border: '#dfe2ec' }
const lead = description.length > 150 ? `${description.slice(0, 147).replace(/\s+\S*$/, '')}…` : description
</script>

<template>
  <div class="w-full h-full flex flex-col justify-between" :style="{ backgroundColor: colors.page, color: colors.text, padding: '72px 80px' }">
    <div class="flex items-center" :style="{ gap: '18px' }">
      <div class="flex items-center justify-center" :style="{ width: '56px', height: '56px', borderRadius: '14px', backgroundColor: colors.accent }">
        <div :style="{ width: '24px', height: '24px', borderRadius: '6px', backgroundColor: '#ffffff' }" />
      </div>
      <span :style="{ fontSize: '36px', fontWeight: 700, letterSpacing: '-0.02em' }">webui.dev</span>
      <span v-if="section" :style="{ fontSize: '30px', color: colors.secondary, marginLeft: '8px' }">/ {{ section }}</span>
    </div>
    <div class="flex flex-col" :style="{ gap: '24px' }">
      <h1 :style="{ fontSize: title.length > 28 ? '68px' : '84px', fontWeight: 700, lineHeight: 1.05, letterSpacing: '-0.03em', margin: 0 }">{{ title }}</h1>
      <p v-if="lead" :style="{ fontSize: '32px', lineHeight: 1.35, color: colors.secondary, margin: 0 }">{{ lead }}</p>
    </div>
    <div :style="{ height: '6px', width: '120px', borderRadius: '3px', backgroundColor: colors.accent }" />
  </div>
</template>
