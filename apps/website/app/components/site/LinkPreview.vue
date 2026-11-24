<script setup lang="ts">
// The preview behind every link to another page (ProseA): one hint for all of them, filled with
// the page the pointer or focus is on. The page list loads on the first link someone points at.
interface PageSummary {
  path: string
  title: string
  description: string
}

const pages = shallowRef<Map<string, PageSummary>>()
const current = ref<string>()
let loading: Promise<void> | undefined

const page = computed(() => (current.value ? pages.value?.get(current.value) : undefined))

function load() {
  loading ??= $fetch<PageSummary[]>('/api/pages.json')
    .then((list) => {
      pages.value = new Map(list.map((entry) => [entry.path, entry]))
    })
    .catch(() => {
      loading = undefined
    })
}

function track(event: Event) {
  const link = (event.target as Element | null)?.closest?.('a[interestfor="link-preview"]')
  if (!(link instanceof HTMLAnchorElement)) return
  load()
  current.value = new URL(link.href).pathname.replace(/\/$/, '') || '/'
}

onMounted(() => {
  document.addEventListener('pointerover', track, { passive: true })
  document.addEventListener('focusin', track)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerover', track)
  document.removeEventListener('focusin', track)
})
</script>

<template>
  <hint-popover id="link-preview" class="link-preview">
    <template v-if="page">
      <strong class="link-preview-title">{{ page.title }}</strong>
      <span v-if="page.description" class="link-preview-description">{{ page.description }}</span>
    </template>
    <span v-else class="link-preview-description">{{ current }}</span>
  </hint-popover>
</template>
