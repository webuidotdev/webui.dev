<script setup lang="ts">
// Copies text to the clipboard. The icon turns into a check for two seconds, and a status message
// tells screen readers it worked.
const props = defineProps<{ code: string; label?: string }>()
const copied = ref(false)
const failed = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

async function copy() {
  clearTimeout(timer)
  try {
    await navigator.clipboard.writeText(props.code)
    copied.value = true
    failed.value = false
  } catch {
    failed.value = true
  }
  timer = setTimeout(() => {
    copied.value = false
    failed.value = false
  }, 2000)
}

onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <span class="copy">
    <button
      type="button"
      class="copy-button"
      data-variant="ghost"
      data-size="sm"
      data-icon-only
      :aria-label="label ?? 'Copy code'"
      :data-hint="copied ? 'Copied' : (label ?? 'Copy code')"
      :data-copied="copied || undefined"
      @click="copy"
    >
      <SiteIcon :name="copied ? 'check' : 'copy'" />
    </button>
    <span role="status" class="visually-hidden">{{ copied ? 'Copied to the clipboard' : failed ? 'Copy failed. Select the code and copy it by hand.' : '' }}</span>
  </span>
</template>
