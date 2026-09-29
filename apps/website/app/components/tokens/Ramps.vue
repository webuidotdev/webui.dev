<script setup lang="ts">
// The 12-step ramps: one row per hue, one column per step, grouped by role.
import type { Token } from '~/composables/useTokens'

const props = defineProps<{ tokens: Token[] }>()
const resolve = useResolvedColor()

const hues = [
  { name: 'gray', label: 'Gray' },
  { name: 'accent', label: 'Accent' },
  { name: 'red', label: 'Red' },
  { name: 'amber', label: 'Amber' },
  { name: 'green', label: 'Green' },
  { name: 'blue', label: 'Blue' },
  { name: 'gray-a', label: 'Gray alpha' },
]
const steps = Array.from({ length: 12 }, (_, index) => index + 1)
const roles = [
  { label: 'Backgrounds', span: 2 },
  { label: 'Components', span: 3 },
  { label: 'Borders', span: 3 },
  { label: 'Solids', span: 2 },
  { label: 'Text', span: 2 },
]
const byName = computed(() => new Map(props.tokens.map((token) => [token.name, token])))
/** `--gray-5`, but `--gray-a5` for the alpha ramp. */
const variable = (hue: string, step: number) => (hue === 'gray-a' ? `--gray-a${step}` : `--${hue}-${step}`)
const value = (hue: string, step: number) => {
  const resolved = resolve(byName.value.get(variable(hue, step)))
  if (!resolved) return ''
  return resolved.alpha !== undefined ? `${Math.round(resolved.alpha * 100)}%` : resolved.hex
}
</script>

<template>
  <SiteScrollRegion label="Color ramps">
    <table class="token-ramps">
      <caption class="visually-hidden">Color ramps: 12 steps per hue</caption>
      <thead>
        <tr class="token-ramps-roles">
          <td />
          <th v-for="role in roles" :key="role.label" :colspan="role.span" scope="colgroup">{{ role.label }}</th>
        </tr>
        <tr>
          <td />
          <th v-for="step in steps" :key="step" scope="col">{{ step }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="hue in hues" :key="hue.name">
          <th scope="row">{{ hue.label }}</th>
          <td v-for="step in steps" :key="step">
            <span class="token-swatch" :data-alpha="hue.name === 'gray-a' ? '' : undefined" :style="{ '--swatch': `var(${variable(hue.name, step)})` }" />
            <code class="token-ramps-value">{{ value(hue.name, step) || variable(hue.name, step).slice(2) }}</code>
          </td>
        </tr>
      </tbody>
    </table>
  </SiteScrollRegion>
</template>
