<script setup lang="ts">
// ::keyboard-map — keys and what they do:
//
//   ::keyboard-map
//   ---
//   keys:
//     - keys: [Escape]
//       action: Closes the sheet and returns focus to the button that opened it.
//     - keys: [Shift+Tab, Tab]
//       action: Moves focus through the sheet.
//   ---
//   ::
interface Entry {
  keys: string | string[]
  action: string
}

const props = withDefaults(defineProps<{ keys?: Entry[]; caption?: string }>(), { keys: () => [], caption: 'Keyboard' })

const labels: Record<string, string> = {
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Enter: 'Enter',
  Escape: 'Esc',
  Space: 'Space',
}
const combos = (entry: Entry) =>
  [entry.keys].flat().map((combo) => combo.split('+').map((key) => ({ key, label: labels[key] ?? key })))
const rows = computed(() => props.keys.map((entry) => ({ ...entry, combos: combos(entry) })))
</script>

<template>
  <SiteScrollRegion :label="caption">
    <table class="keyboard-map">
      <caption class="visually-hidden">{{ caption }}</caption>
      <thead>
        <tr>
          <th scope="col">Keys</th>
          <th scope="col">Action</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="String(row.keys)">
          <th scope="row">
            <span v-for="(combo, index) in row.combos" :key="index" class="keyboard-combo">
              <kbd v-if="combo.length > 1"><kbd v-for="part in combo" :key="part.key">{{ part.label }}</kbd></kbd>
              <kbd v-else>{{ combo[0]?.label }}</kbd>
            </span>
          </th>
          <td>{{ row.action }}</td>
        </tr>
      </tbody>
    </table>
  </SiteScrollRegion>
</template>
