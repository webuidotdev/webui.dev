<script setup lang="ts">
// A live demo without the toolbar or the code: the files run in a fixed-height window that
// follows the site's color scheme and theme. It loads when it nears the viewport. Used by the
// element showcase; ::demo (DemoView) is the full version.
import { applyDemoState, demoDocument, type DemoFiles } from '#shared/demo'

const props = withDefaults(
  defineProps<{
    files: DemoFiles
    title: string
    center?: boolean
    padding?: string
    /** `phone`: the window keeps a phone's width, centered. */
    device?: 'phone'
  }>(),
  { center: true, padding: undefined, device: undefined },
)

const appearance = useAppearance()
const mounted = useMounted()
const box = useTemplateRef<HTMLElement>('box')
const frame = useTemplateRef<HTMLIFrameElement>('frame')
const active = ref(false)
const frameKey = ref(0)
const srcdoc = ref<string>()
let observer: IntersectionObserver | undefined

const state = computed(() => ({
  scheme: mounted.value && appearance.ready.value ? appearance.scheme.value : undefined,
  theme: mounted.value ? appearance.theme.value : ('default' as const),
  dir: 'ltr' as const,
  reducedMotion: false,
}))

function build() {
  srcdoc.value = demoDocument({
    title: props.title,
    files: props.files,
    fit: 'viewport',
    center: props.center,
    padding: props.padding,
    ...state.value,
  })
}

function onLoad() {
  const doc = frame.value?.contentDocument
  if (doc?.body) applyDemoState(doc, state.value)
}

watch(state, onLoad, { deep: true })

onMounted(() => {
  if (!box.value) return
  observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      observer?.disconnect()
      build()
      active.value = true
    },
    { rootMargin: '300px 0px' },
  )
  observer.observe(box.value)
})
onBeforeUnmount(() => observer?.disconnect())

// Back from a dev server restart: load the demo again once its files are served.
useDemoRecovery(frame, () => {
  build()
  frameKey.value++
})
</script>

<template>
  <div ref="box" class="demo-live" :data-device="device">
    <iframe v-if="active" ref="frame" :key="frameKey" :title="`${title} demo`" :srcdoc="srcdoc" @load="onLoad" />
  </div>
</template>
