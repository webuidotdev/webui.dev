<script setup lang="ts">
// Copies text to the clipboard: `code` as given, or the text at `from`, fetched on demand. The
// icon turns into a check for two seconds, and a status message tells screen readers it worked.
// With `text`, the button shows it as its label; otherwise it's an icon with a hint.
const props = defineProps<{ code?: string; from?: string; label?: string; text?: string }>()
const copied = ref(false)
const failed = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

let loaded: Promise<string> | undefined
/** The text at `from`, fetched once; a failed fetch is tried again on the next copy. */
function load() {
  loaded ??= fetch(props.from ?? '')
    .then((response) => (response.ok ? response.text() : Promise.reject(new Error(`${response.status}`))))
    .catch((error: unknown) => {
      loaded = undefined
      throw error
    })
  return loaded
}

/** Fetch ahead when the pointer or focus arrives, so the copy is instant. */
function prefetch() {
  if (props.from) load().catch(() => {})
}

async function write() {
  if (!props.from) return navigator.clipboard.writeText(props.code ?? '')
  // Safari allows a write only while the click is being handled: give the clipboard the promise
  // of the text, so the fetch may finish after the click.
  if (typeof ClipboardItem === 'function' && navigator.clipboard.write) {
    try {
      const blob = load().then((value) => new Blob([value], { type: 'text/plain' }))
      return await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })])
    } catch {
      // Fall back to writing the text itself.
    }
  }
  return navigator.clipboard.writeText(await load())
}

async function copy() {
  clearTimeout(timer)
  try {
    await write()
    copied.value = true
    failed.value = false
  } catch {
    copied.value = false
    failed.value = true
  }
  timer = setTimeout(() => {
    copied.value = false
    failed.value = false
  }, 2000)
}

onBeforeUnmount(() => clearTimeout(timer))

const name = computed(() => props.label ?? 'Copy code')
const failure = computed(() => (props.from ? 'Copy failed. Open the Markdown and copy it from there.' : 'Copy failed. Select the code and copy it by hand.'))
</script>

<template>
  <span class="copy">
    <button
      type="button"
      class="copy-button"
      :data-variant="text ? undefined : 'ghost'"
      data-size="sm"
      :data-icon-only="text ? undefined : ''"
      :aria-label="text ? undefined : name"
      :data-hint="text ? undefined : copied ? 'Copied' : name"
      :data-copied="copied || undefined"
      :data-failed="failed || undefined"
      @pointerenter="prefetch"
      @focus="prefetch"
      @click="copy"
    >
      <SiteIcon :name="copied ? 'check' : 'copy'" />
      <template v-if="text">{{ text }}</template>
    </button>
    <span role="status" class="visually-hidden">{{ copied ? 'Copied to the clipboard' : failed ? failure : '' }}</span>
  </span>
</template>
