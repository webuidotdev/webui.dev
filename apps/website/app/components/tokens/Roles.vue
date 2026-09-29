<script setup lang="ts">
// Accent and status colors as a matrix: a family per row, a role per column
// (--color-<family>-<role>), with the value in the current theme and scheme.
import type { Token } from '~/composables/useTokens'

const props = defineProps<{ tokens: Token[] }>()
const resolve = useResolvedColor()
const byName = computed(() => new Map(props.tokens.map((token) => [token.name, token])))

const families = [
  { name: 'accent', label: 'Accent' },
  { name: 'danger', label: 'Danger' },
  { name: 'warning', label: 'Warning' },
  { name: 'success', label: 'Success' },
  { name: 'info', label: 'Info' },
]
const roles = [
  { suffix: 'subtle-bg', label: 'Subtle' },
  { suffix: 'border', label: 'Border' },
  { suffix: 'solid', label: 'Solid' },
  { suffix: 'solid-hover', label: 'Solid hover' },
  { suffix: 'text', label: 'Text' },
]
const name = (family: string, role: string) => `--color-${family}-${role}`
</script>

<template>
  <SiteScrollRegion label="Accent and status colors">
    <table class="token-roles">
      <caption class="visually-hidden">Accent and status colors, --color-family-role</caption>
      <thead>
        <tr>
          <td />
          <th v-for="role in roles" :key="role.suffix" scope="col">
            {{ role.label }}
            <code>-{{ role.suffix }}</code>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="family in families" :key="family.name">
          <th scope="row">{{ family.label }}</th>
          <td v-for="role in roles" :key="role.suffix">
            <span
              v-if="role.suffix === 'text'"
              class="token-swatch token-roles-text"
              :style="{ color: `var(${name(family.name, role.suffix)})` }"
              aria-hidden="true"
            />
            <span v-else class="token-swatch" :style="{ backgroundColor: `var(${name(family.name, role.suffix)})` }" />
            <code class="token-ramps-value">{{ resolve(byName.get(name(family.name, role.suffix)))?.hex ?? '' }}</code>
          </td>
        </tr>
      </tbody>
    </table>
  </SiteScrollRegion>
</template>
