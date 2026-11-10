<script setup lang="ts">
// A live demo: the snippet runs in an iframe that loads the built package from /ui, framed as a
// desktop page (height follows the content, or a fixed viewport with `fit="viewport"`), a tablet
// or a phone. The toolbar changes the color
// scheme, theme, direction and motion preference of the live document, without a reload. The
// frame is created when it nears the viewport; the code below it is server-rendered.
import { applyDemoState, demoDocument, demoThemes, devices, type DemoDevice, type DemoDirection, type DemoFit, type DemoScheme, type DemoState, type DemoTheme } from '#shared/demo'
import { runnableFiles, type CodeFile } from '~/utils/demo-files'

const props = withDefaults(
  defineProps<{
    files: CodeFile[]
    title?: string
    device?: DemoDevice
    /** Smallest stage height on desktop, a CSS length; the viewport's height with `fit="viewport"`. */
    minHeight?: string
    /**
     * Desktop only. `content`: the frame grows with the page. `viewport`: the frame is a fixed
     * window that scrolls, so fixed overlays stay in view and scroll-driven effects run.
     */
    fit?: DemoFit
    padding?: string
    center?: boolean
    theme?: DemoTheme
    scheme?: DemoScheme
    dir?: DemoDirection
    /** A page to load instead of the snippet (a pattern's /demos/<name>). */
    src?: string
    hideCode?: boolean
  }>(),
  { device: 'desktop', minHeight: undefined, fit: 'content', center: true, dir: 'ltr', hideCode: false },
)

const appearance = useAppearance()
// The site's scheme and theme apply once this demo has mounted (it may hydrate after the app).
const mounted = useMounted()
const id = useId()
const name = computed(() => props.title ?? 'Demo')

const device = ref<DemoDevice>(props.device)
const localScheme = ref<DemoScheme | undefined>(props.scheme)
const localTheme = ref<DemoTheme | undefined>(props.theme)
const dir = ref<DemoDirection>(props.dir)
const reducedMotion = ref(false)

const state = computed<DemoState>(() => ({
  scheme: localScheme.value ?? (mounted.value && appearance.ready.value ? appearance.scheme.value : undefined),
  theme: localTheme.value ?? (mounted.value ? appearance.theme.value : 'default'),
  dir: dir.value,
  reducedMotion: reducedMotion.value,
}))
const dark = computed(() => state.value.scheme === 'dark')
const fit = computed<DemoFit>(() => (device.value === 'desktop' ? props.fit : 'viewport'))
/** Desktop stage height: at least this with content fit, exactly this with viewport fit. */
const stageHeight = computed(() => props.minHeight ?? (props.fit === 'viewport' ? '30rem' : '10rem'))

const deviceOptions = (Object.keys(devices) as DemoDevice[]).map((value) => ({ value, label: devices[value].label }))

// The frame
const stage = useTemplateRef<HTMLElement>('stage')
const frame = useTemplateRef<HTMLIFrameElement>('frame')
const active = ref(false)
const frameKey = ref(0)
const srcdoc = ref<string>()
const contentHeight = ref<number>()
let resize: ResizeObserver | undefined
let visibility: IntersectionObserver | undefined

const assets = useDemoAssets()
const usesElements = computed(() => /<[a-z][a-z\d]*-[a-z\d-]*[\s>/]/.test(runnableFiles(props.files).html))

function documentFor(origin = '') {
  return demoDocument({
    title: name.value,
    files: runnableFiles(props.files),
    fit: fit.value,
    center: props.center,
    padding: props.padding,
    minHeight: stageHeight.value,
    origin,
    ...state.value,
  })
}

function activate() {
  if (!props.src) srcdoc.value = documentFor()
  active.value = true
}

function reload() {
  resize?.disconnect()
  contentHeight.value = undefined
  if (!props.src) srcdoc.value = documentFor()
  frameKey.value++
}

function onLoad() {
  const doc = frame.value?.contentDocument
  if (!doc?.body) return
  doc.documentElement.dataset.fit = fit.value
  applyDemoState(doc, state.value)
  resize?.disconnect()
  const Observer = doc.defaultView?.ResizeObserver
  if (!Observer) return
  // Measured in the frame's own realm. Capped, so content sized to the viewport can't grow forever.
  resize = new Observer(() => {
    contentHeight.value = Math.min(Math.ceil(doc.body.getBoundingClientRect().height), 2400)
  })
  resize.observe(doc.body)
}

function openInNewTab() {
  const source = props.src ? new URL(props.src, location.href).href : undefined
  if (source) {
    window.open(source, '_blank', 'noopener')
    return
  }
  const url = URL.createObjectURL(new Blob([documentFor(location.origin)], { type: 'text/html' }))
  window.open(url, '_blank', 'noopener')
}

watch(
  state,
  (next) => {
    const doc = frame.value?.contentDocument
    if (doc?.body) applyDemoState(doc, next)
  },
  { deep: true },
)

watch(fit, (next) => {
  const doc = frame.value?.contentDocument
  if (doc?.documentElement) doc.documentElement.dataset.fit = next
})

onMounted(() => {
  if (!stage.value) return
  visibility = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        visibility?.disconnect()
        activate()
      }
    },
    { rootMargin: '400px 0px' },
  )
  visibility.observe(stage.value)
})

onBeforeUnmount(() => {
  visibility?.disconnect()
  resize?.disconnect()
})

// Back from a dev server restart: load the demo again once its files are served.
useDemoRecovery(frame, reload)

const frameHeight = computed(() => (fit.value === 'content' && contentHeight.value ? `${contentHeight.value}px` : undefined))

function onThemeChange(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  if (demoThemes.some((theme) => theme.value === value)) localTheme.value = value as DemoTheme
}
</script>

<template>
  <figure class="demo" :data-device="device" :aria-labelledby="title ? `${id}-title` : undefined">
    <div class="demo-toolbar">
      <p v-if="title" :id="`${id}-title`" class="demo-title">{{ title }}</p>
      <fieldset class="segmented-control demo-devices" data-size="sm">
        <legend>Preview size</legend>
        <label v-for="option in deviceOptions" :key="option.value" :data-hint="option.label">
          <input v-model="device" type="radio" :name="`${id}-device`" :value="option.value">
          <SiteIcon :name="option.value" />
          <span class="visually-hidden">{{ option.label }}</span>
        </label>
      </fieldset>
      <div class="demo-actions" role="group" aria-label="Preview settings">
        <button
          type="button"
          data-variant="ghost"
          data-size="sm"
          data-icon-only
          :aria-pressed="dark"
          aria-label="Dark mode"
          data-hint="Dark mode"
          @click="localScheme = dark ? 'light' : 'dark'"
        >
          <SiteIcon name="moon" />
        </button>
        <button
          type="button"
          data-variant="ghost"
          data-size="sm"
          data-icon-only
          :aria-pressed="dir === 'rtl'"
          aria-label="Right to left"
          data-hint="Right to left"
          @click="dir = dir === 'rtl' ? 'ltr' : 'rtl'"
        >
          <SiteIcon name="direction" />
        </button>
        <button
          type="button"
          data-variant="ghost"
          data-size="sm"
          data-icon-only
          :aria-pressed="reducedMotion"
          aria-label="Reduce motion"
          data-hint="Reduce motion"
          @click="reducedMotion = !reducedMotion"
        >
          <SiteIcon name="motion" />
        </button>
        <label class="visually-hidden" :for="`${id}-theme`">Theme</label>
        <select :id="`${id}-theme`" class="demo-theme" :value="state.theme" @change="onThemeChange">
          <option v-for="option in demoThemes" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
        <button type="button" data-variant="ghost" data-size="sm" data-icon-only aria-label="Reload" data-hint="Reload" @click="reload">
          <SiteIcon name="reload" />
        </button>
        <button
          type="button"
          data-variant="ghost"
          data-size="sm"
          data-icon-only
          aria-label="Open in a new tab"
          data-hint="Open in a new tab"
          @click="openInNewTab"
        >
          <SiteIcon name="external" />
        </button>
      </div>
    </div>

    <div ref="stage" class="demo-stage" :data-fit="fit" :data-device="device">
      <p v-if="assets.css === false" class="demo-notice callout" data-tone="warning" role="note">
        <SiteIcon name="warning" />
        <span>The demo stylesheet isn’t built yet. Run <code>pnpm build:ui</code>, then reload.</span>
      </p>
      <p v-else-if="assets.elements === false && usesElements" class="demo-notice callout" data-tone="info" role="note">
        <SiteIcon name="info" />
        <span>The elements aren’t built yet, so they stay plain HTML. Run <code>pnpm build:ui</code>, then reload.</span>
      </p>

      <DeviceFrame :device="device" :height="device === 'desktop' ? (frameHeight ?? stageHeight) : undefined">
        <iframe
          v-if="active"
          ref="frame"
          :key="frameKey"
          class="demo-frame"
          :title="`${name} preview`"
          :src="src"
          :srcdoc="src ? undefined : srcdoc"
          @load="onLoad"
        />
      </DeviceFrame>
    </div>

    <DemoCode v-if="!hideCode" :files="files" :label="title ? `${title} files` : 'Files'" />
  </figure>
</template>
