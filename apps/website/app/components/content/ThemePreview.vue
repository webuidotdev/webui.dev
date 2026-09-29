<script setup lang="ts">
// ::theme-preview — the same controls in every theme and both color schemes, side by side.
// Each sample is a theme island (data-theme) inside a scheme island (data-color-scheme).
import { siteThemes } from '~/composables/useAppearance'

const id = useId()
const schemes = ['light', 'dark'] as const
</script>

<template>
  <div class="theme-previews">
    <!-- Groups, not headed sections: the page's own sections describe each theme. -->
    <div v-for="theme in siteThemes" :key="theme.value" class="theme-preview" role="group" :aria-labelledby="`${id}-${theme.value}`">
      <p :id="`${id}-${theme.value}`" class="theme-preview-title">{{ theme.label }}</p>
      <div class="theme-preview-schemes">
        <div
          v-for="scheme in schemes"
          :key="scheme"
          class="theme-sample"
          :data-theme="theme.value"
          :data-color-scheme="scheme"
          role="group"
          :aria-label="`${theme.label} theme, ${scheme}`"
        >
          <p class="theme-sample-heading">Notifications</p>
          <label class="switch-row">Replies <input type="checkbox" role="switch" checked></label>
          <div class="theme-sample-row">
            <button type="button" data-variant="solid" data-size="sm">Save</button>
            <button type="button" data-size="sm">Cancel</button>
            <span class="badge" data-tone="accent">New</span>
          </div>
          <fieldset class="segmented-control" data-size="sm">
            <legend>Range</legend>
            <label><input type="radio" :name="`${id}-${theme.value}-${scheme}`" value="day"> Day</label>
            <label><input type="radio" :name="`${id}-${theme.value}-${scheme}`" value="week" checked> Week</label>
          </fieldset>
        </div>
      </div>
    </div>
  </div>
</template>
