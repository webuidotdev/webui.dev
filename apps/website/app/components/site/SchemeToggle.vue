<script setup lang="ts">
// Two states: follow the system, or pin the opposite scheme. The icon shows the scheme the page
// has now (CSS reads the color-scheme meta, so it's right from the first paint); the label
// names the action.
const { scheme, ready, toggleScheme } = useAppearance()
const mounted = useMounted()
const label = computed(() => (mounted.value && ready.value && scheme.value === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'))
</script>

<template>
  <button
    type="button"
    class="scheme-toggle"
    data-variant="ghost"
    data-icon-only
    :aria-label="label"
    :data-hint="label"
    data-tool-name="toggle-color-scheme"
    data-tool-description="Switch the page between light and dark mode"
    @click="toggleScheme"
  >
    <SiteIcon name="sun" class="scheme-toggle-light" />
    <SiteIcon name="moon" class="scheme-toggle-dark" />
  </button>
</template>
