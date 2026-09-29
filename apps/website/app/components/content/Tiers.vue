<script setup lang="ts">
// ::tiers — the platform features something relies on, each with its Baseline status, our tier,
// browser versions and what happens where it's missing. Give the web-features ids, or an element
// or pattern to read them from:
//
//   ::tiers{features="popover,anchor-positioning"}
//   ::tiers{tag="sheet-view"}
//   ::tiers{pattern="alert-dialog"}
import { browsers, tiers } from '#shared/tiers'

interface Feature {
  id: string
  found: boolean
  name: string
  description: string
  baseline: 'widely' | 'newly' | 'polyfill' | 'limited'
  tier: keyof typeof tiers
  since: { newly: string | null; widely: string | null }
  support: Record<string, string>
  polyfill: string | null
  note?: string
  mdn?: string
  webstatus: string
}

const props = withDefaults(defineProps<{ features?: string; tag?: string; pattern?: string }>(), {
  features: undefined,
  tag: undefined,
  pattern: undefined,
})

const { data: ids } = await useAsyncData(
  `tiers-ids:${props.features ?? ''}:${props.tag ?? ''}:${props.pattern ?? ''}`,
  async () => {
    if (props.features) return props.features.split(',').map((id) => id.trim()).filter(Boolean)
    if (props.tag) {
      const response = await $fetch<{ declaration: { platform?: string[] } | null }>(`/api/elements/${props.tag}`)
      return response.declaration?.platform ?? []
    }
    if (props.pattern) {
      const entry = await queryCollection('patterns').where('pattern', '=', props.pattern).select('platform').first()
      return (entry?.platform as string[] | undefined) ?? []
    }
    return []
  },
  { default: () => [] as string[] },
)

const { data } = await useFetch<{ features: Feature[] }>('/api/features', {
  key: `tiers:${ids.value.join(',')}`,
  query: { ids: ids.value.join(',') },
  default: () => ({ features: [] }),
})

const month = new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric', timeZone: 'UTC' })
/** web-features writes approximate dates as "≤2020-03-24". */
function since(date: string | null) {
  const match = date?.match(/(\d{4}-\d{2}-\d{2})/)
  if (!match) return 'an earlier release'
  const formatted = month.format(new Date(`${match[1]}T00:00:00Z`))
  return date?.startsWith('≤') ? `${formatted} or earlier` : formatted
}

function status(feature: Feature) {
  if (!feature.found) return 'Not in web-features yet'
  if (feature.baseline === 'widely') return `Baseline widely available since ${since(feature.since.widely)}`
  if (feature.baseline === 'newly') return `Baseline newly available since ${since(feature.since.newly)}`
  return 'Limited availability'
}

function support(feature: Feature) {
  const shown = browsers.filter((browser) => browser.id !== 'safari_ios' || feature.support.safari_ios !== feature.support.safari)
  return shown.map((browser) => ({ name: browser.name, version: feature.support[browser.id] }))
}
</script>

<template>
  <ul v-if="data.features.length" role="list" class="tiers">
    <li v-for="feature in data.features" :key="feature.id" class="tiers-item">
      <div class="tiers-head">
        <p class="tiers-name">
          <a v-if="feature.mdn" :href="feature.mdn">{{ feature.name }}</a>
          <a v-else :href="feature.webstatus">{{ feature.name }}</a>
        </p>
        <TierBadge :tier="feature.tier" />
      </div>
      <p class="tiers-status">
        {{ status(feature) }}
        <template v-if="feature.polyfill"> · polyfilled with {{ feature.polyfill }}</template>
      </p>
      <ul role="list" class="tiers-support" :aria-label="`${feature.name} support`">
        <li v-for="browser in support(feature)" :key="browser.name" :data-supported="browser.version ? '' : undefined">
          <span>{{ browser.name }}</span>
          <span>{{ browser.version ? `${browser.version}+` : 'No' }}</span>
        </li>
      </ul>
      <p v-if="feature.note" class="tiers-note">{{ feature.note }}</p>
    </li>
  </ul>
  <p v-else-if="tag" class="tiers-empty">The platform features of <code>&lt;{{ tag }}&gt;</code> are listed once it is in the Custom Elements Manifest.</p>
</template>
