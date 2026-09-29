<script setup lang="ts">
// The site theme: a native select (the customizable picker where supported). Every theme file is
// loaded, so switching only changes data-theme on <html>.
const { theme, ready, setTheme } = useAppearance()
// The stored theme shows once this component has mounted, so hydration matches the server.
const mounted = useMounted()
const id = useId()

function onChange(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  if (isSiteTheme(value)) setTheme(value)
}
</script>

<template>
  <div class="theme-select">
    <SiteIcon name="palette" class="theme-select-icon" />
    <label :for="id" class="visually-hidden">Theme</label>
    <select :id="id" :value="mounted && ready ? theme : 'default'" @change="onChange">
      <option v-for="option in siteThemes" :key="option.value" :value="option.value">{{ option.label }}</option>
    </select>
  </div>
</template>
