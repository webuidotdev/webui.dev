<script setup lang="ts">
// What each element costs a page, from the CDN build's chunk graph (`pnpm size`): the eager path
// that loads with the page, the first interaction that loads when the element wakes, and what loads
// only on demand. Gzip bytes; shared chunks count in full, as for the first element on a page.
interface Row {
  tag: string
  code: number
  core: number
  eager: number
  interaction: number
  onDemand: number
  budgets: { code: number; eager: number; interaction: number; onDemand: number }
}
const { data } = await useFetch<{ elements: Row[] }>('/api/size', { default: () => ({ elements: [] }) })
const rows = computed(() => data.value.elements.toSorted((a, b) => b.eager + b.interaction - (a.eager + a.interaction)))
const widest = computed(() => Math.max(1, ...rows.value.map((row) => row.eager + row.interaction + row.onDemand)))
const kB = (bytes: number) => `${(bytes / 1024).toFixed(1)} kB`
/** A share of the widest row, in the bar's 0–100 units. */
const share = (bytes: number) => Number(((bytes / widest.value) * 100).toFixed(2))

useSeoMeta({
  title: 'Bundle map',
  description: 'What each element costs a page: the eager path, the first interaction and what loads on demand, in gzip bytes.',
})
</script>

<template>
  <div class="doc">
    <article class="doc-article doc-wide">
      <SitePageHeader title="Bundle map" description="What each element costs a page, measured on the CDN build in gzip bytes. Shared chunks count in full, as for the first element on a page." />

      <dl class="bundle-legend">
        <div><dt><span class="bundle-key" data-part="eager" />Eager path</dt><dd>loads with the page: the runtime, the class and the autoloader</dd></div>
        <div><dt><span class="bundle-key" data-part="interaction" />First interaction</dt><dd>loads when the element wakes: its behavior and the controllers it uses</dd></div>
        <div><dt><span class="bundle-key" data-part="on-demand" />On demand</dt><dd>loads only for a feature that asks for it, like a sheet presentation</dd></div>
      </dl>

      <table class="bundle-table">
        <caption class="visually-hidden">Gzip bytes per element</caption>
        <thead>
          <tr>
            <th scope="col">Element</th>
            <th scope="col">Weight</th>
            <th scope="col" data-numeric>Eager</th>
            <th scope="col" data-numeric>First interaction</th>
            <th scope="col" data-numeric>Element code</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.tag">
            <th scope="row"><NuxtLink :to="`/elements/${row.tag}`"><code>&lt;{{ row.tag }}&gt;</code></NuxtLink></th>
            <td class="bundle-bar-cell" aria-hidden="true">
              <!-- SVG widths are attributes, not inline styles, so a strict CSP holds. -->
              <svg class="bundle-bar" viewBox="0 0 100 4" preserveAspectRatio="none">
                <rect data-part="eager" x="0" y="0" height="4" :width="share(row.eager)" />
                <rect data-part="interaction" :x="share(row.eager)" y="0" height="4" :width="share(row.interaction)" />
                <rect data-part="on-demand" :x="share(row.eager + row.interaction)" y="0" height="4" :width="share(row.onDemand)" />
              </svg>
            </td>
            <td data-numeric :data-over="row.eager > row.budgets.eager || undefined">{{ kB(row.eager) }}</td>
            <td data-numeric :data-over="row.interaction > row.budgets.interaction || undefined">{{ kB(row.interaction) }}</td>
            <td data-numeric>{{ kB(row.code) }}</td>
          </tr>
        </tbody>
      </table>
      <p v-if="!rows.length" class="index-section-lead">Run <code>pnpm build:ui && pnpm size</code> to measure the build.</p>
    </article>
  </div>
</template>

<style scoped>
.bundle-legend {
  display: grid;
  gap: var(--space-2);
  margin-block: var(--space-5);

  & dt {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    font-weight: var(--weight-medium);
  }

  & dd {
    display: inline;
    margin-inline-start: var(--space-2);
    color: var(--color-text-secondary);
  }
}

.bundle-table {
  inline-size: 100%;
}

.bundle-bar-cell {
  inline-size: 40%;
}

.bundle-bar {
  display: block;
  inline-size: 100%;
  block-size: 0.75rem;
  border-radius: var(--radius-full);
  background-color: var(--color-bg-sunken);
}

rect[data-part="eager"],
.bundle-key[data-part="eager"] {
  fill: var(--color-accent-solid);
  background-color: var(--color-accent-solid);
}

rect[data-part="interaction"],
.bundle-key[data-part="interaction"] {
  fill: color-mix(in oklab, var(--color-accent-solid) 45%, var(--color-bg-surface));
  background-color: color-mix(in oklab, var(--color-accent-solid) 45%, var(--color-bg-surface));
}

rect[data-part="on-demand"],
.bundle-key[data-part="on-demand"] {
  fill: var(--color-border-strong);
  background-color: var(--color-border-strong);
}

.bundle-key {
  display: inline-block;
  inline-size: 0.75rem;
  block-size: 0.75rem;
  border-radius: var(--radius-full);
}

[data-over] {
  color: var(--color-danger-text);
  font-weight: var(--weight-semibold);
}
</style>
