<script setup lang="ts">
// ::tiers — the platform features something relies on, each with its Baseline status, our tier,
// browser versions and what happens where it's missing. Give the web-features ids, or an element
// or pattern to read them from:
//
//   ::tiers{features="popover,anchor-positioning"}
//   ::tiers{tag="sheet-view"}
//   ::tiers{pattern="alert-dialog"}
//
// Notes follow the page: on an element's or pattern's page (or with `context`), that element's
// own fallbacks replace the generic ones. Related features (anchor positioning and its parts)
// share one row.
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
  detail?: string
  related?: Feature[]
}

const props = withDefaults(defineProps<{ features?: string; tag?: string; pattern?: string; context?: string }>(), {
  features: undefined,
  tag: undefined,
  pattern: undefined,
  context: undefined,
})

const route = useRoute()
/** The element or pattern whose notes apply: named, or the page this list is on. */
const context = computed(() => props.context ?? props.tag ?? props.pattern ?? route.path.match(/^\/(?:elements|patterns)\/([a-z\d-]+)\/?$/)?.[1])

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
  key: `tiers:${ids.value.join(',')}:${context.value ?? ''}`,
  query: { ids: ids.value.join(','), ...(context.value ? { context: context.value } : {}) },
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

/** Text with `code` spans, as the override notes in features.json write them. */
function segments(text: string) {
  return text.split('`').map((part, index) => ({ part, code: index % 2 === 1 }))
}

/** "Chrome 125+, Safari 26+" for a related feature: only the browsers that have it. */
function supportSummary(feature: Feature) {
  const having = support(feature).filter((browser) => browser.version)
  return having.length ? having.map((browser) => `${browser.name} ${browser.version}+`).join(', ') : 'No browser yet'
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
      <p v-if="feature.detail" class="tiers-detail">
        <template v-for="(segment, index) in segments(feature.detail)" :key="index"><code v-if="segment.code">{{ segment.part }}</code><template v-else>{{ segment.part }}</template></template>
      </p>
      <p v-if="feature.note" class="tiers-note">{{ feature.note }}</p>
      <ul v-if="feature.related?.length" role="list" class="tiers-related" :aria-label="`Parts of ${feature.name}`">
        <li v-for="part in feature.related" :key="part.id">
          <div class="tiers-head">
            <p class="tiers-name">
              <a :href="part.mdn ?? part.webstatus">{{ part.name }}</a>
            </p>
            <TierBadge :tier="part.tier" />
          </div>
          <p class="tiers-status">{{ status(part) }} · {{ supportSummary(part) }}</p>
          <p v-if="part.note" class="tiers-note">{{ part.note }}</p>
        </li>
      </ul>
    </li>
  </ul>
  <p v-else-if="tag" class="tiers-empty">The platform features of <code>&lt;{{ tag }}&gt;</code> are listed once it is in the Custom Elements Manifest.</p>
</template>
