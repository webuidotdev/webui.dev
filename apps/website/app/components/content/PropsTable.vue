<script setup lang="ts">
// ::props-table — a hand-written reference table:
//
//   ::props-table
//   ---
//   rows:
//     - name: css
//       type: boolean | string | string[]
//       default: "true"
//       description: The design system stylesheet.
//   ---
//   ::
interface Row {
  name: string
  type?: string
  default?: string | number | boolean
  description?: string
}

withDefaults(defineProps<{ rows?: Row[]; caption?: string; name?: string }>(), { rows: () => [], caption: undefined, name: 'Name' })
</script>

<template>
  <SiteScrollRegion :label="caption">
    <table class="reference-table">
      <caption v-if="caption" class="visually-hidden">{{ caption }}</caption>
      <thead>
        <tr>
          <th scope="col">{{ name }}</th>
          <th scope="col">Type</th>
          <th scope="col">Default</th>
          <th scope="col">Description</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.name">
          <th scope="row"><code>{{ row.name }}</code></th>
          <td><code v-if="row.type" class="reference-type">{{ row.type }}</code></td>
          <td><code v-if="row.default !== undefined && row.default !== ''">{{ row.default }}</code><span v-else aria-label="None">—</span></td>
          <td class="reference-description">{{ row.description }}</td>
        </tr>
      </tbody>
    </table>
  </SiteScrollRegion>
</template>
