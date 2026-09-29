<script setup lang="ts">
// A phone or tablet around a live screen. The screen keeps the device's CSS size (390×844 or
// 820×1180), so media queries inside see the real viewport, and the device scales down to fit the
// column and the window. `desktop` drops the frame and fills the width, so a demo can switch sizes
// without reloading its page. Usable in markdown around any content:
//
//   ::device-frame{device="phone"}
//   ![A screenshot of a sheet](/screens/sheet.png)
//   ::
import { devices } from '#shared/demo'

const props = withDefaults(
  defineProps<{
    device?: 'desktop' | 'tablet' | 'phone' | string
    /** Screen height on desktop, a CSS length. */
    height?: string
    label?: string
  }>(),
  { device: 'phone', height: undefined, label: undefined },
)

const kind = computed(() => (props.device === 'tablet' || props.device === 'desktop' ? props.device : 'phone'))
const framed = computed(() => kind.value !== 'desktop')
const screen = computed(() => ({ width: devices[kind.value].width ?? 390, height: devices[kind.value].height ?? 844 }))
const bezel = computed(() => (kind.value === 'phone' ? 12 : 16))
const outer = computed(() => ({ width: screen.value.width + 2 * bezel.value, height: screen.value.height + 2 * bezel.value }))

const box = useTemplateRef<HTMLElement>('box')
// Until measured: fit a typical laptop window.
const scale = ref(Math.min(1, 700 / outer.value.height))
let observer: ResizeObserver | undefined

function fit() {
  const width = box.value?.clientWidth
  if (!width || !framed.value) return
  const height = Math.max(420, Math.min(innerHeight * 0.72, 720))
  scale.value = Math.min(1, width / outer.value.width, height / outer.value.height)
}

onMounted(() => {
  fit()
  observer = new ResizeObserver(fit)
  if (box.value) observer.observe(box.value)
  addEventListener('resize', fit, { passive: true })
})
onBeforeUnmount(() => {
  observer?.disconnect()
  removeEventListener('resize', fit)
})
watch(kind, () => {
  scale.value = Math.min(1, 700 / outer.value.height)
  nextTick(fit)
})

const boxStyle = computed(() => (framed.value ? { blockSize: `${Math.ceil(outer.value.height * scale.value)}px` } : undefined))
const bodyStyle = computed(() =>
  framed.value
    ? { inlineSize: `${outer.value.width}px`, blockSize: `${outer.value.height}px`, padding: `${bezel.value}px`, scale: String(scale.value) }
    : undefined,
)
const screenStyle = computed(() =>
  framed.value ? { inlineSize: `${screen.value.width}px`, blockSize: `${screen.value.height}px` } : props.height ? { blockSize: props.height } : undefined,
)
</script>

<template>
  <div ref="box" class="device" :data-device="kind" :style="boxStyle" :role="label ? 'img' : undefined" :aria-label="label">
    <div class="device-body" :style="bodyStyle">
      <div class="device-screen" :style="screenStyle">
        <slot />
      </div>
    </div>
  </div>
</template>
