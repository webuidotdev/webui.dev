<script setup lang="ts">
// A still preview of a pattern: its /demos page in an inert, scaled-down frame that follows the
// site's color scheme and theme. Decorative: the card around it carries the name and the link.
import { applyDemoState } from '#shared/demo'

const props = defineProps<{ name: string }>()
const appearance = useAppearance()
const frame = useTemplateRef<HTMLIFrameElement>('frame')
const box = useTemplateRef<HTMLElement>('box')
const active = ref(false)
const frameKey = ref(0)
let observer: IntersectionObserver | undefined

const state = computed(() => ({
  scheme: appearance.ready.value ? appearance.scheme.value : undefined,
  theme: appearance.theme.value,
  dir: 'ltr' as const,
  reducedMotion: true,
}))

function apply() {
  const doc = frame.value?.contentDocument
  if (doc?.body) applyDemoState(doc, state.value)
}

watch(state, apply, { deep: true })

onMounted(() => {
  if (!box.value) return
  observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      observer?.disconnect()
      active.value = true
    },
    { rootMargin: '300px 0px' },
  )
  observer.observe(box.value)
})
onBeforeUnmount(() => observer?.disconnect())

// Back from a dev server restart: load the page again once its files are served.
useDemoRecovery(frame, () => frameKey.value++)
</script>

<template>
  <div ref="box" class="preview" aria-hidden="true">
    <iframe v-if="active" ref="frame" :key="frameKey" :src="`/demos/${props.name}`" title="Preview" tabindex="-1" inert loading="lazy" @load="apply" />
  </div>
</template>
