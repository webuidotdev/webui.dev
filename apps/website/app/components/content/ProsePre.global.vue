<script setup lang="ts">
// Fenced code blocks: a header with the file name (or language), the line count, line-number and
// wrap toggles and a copy button. Blocks over `collapseAfter` lines start collapsed to a
// scrollable window, with a button that shows every line. Syntax colors come from design tokens (shared/code-theme.ts). Shell
// blocks with npm commands render every package manager's version (computed on the server with
// nypm) and show the one picked globally. `bare` renders only the <pre>, for components that frame
// code themselves (::demo, ::tabs).
import { packageManagers, type PackageManagerName } from '#shared/package-managers'

const props = withDefaults(
  defineProps<{
    code?: string
    language?: string | null
    filename?: string | null
    highlights?: number[]
    meta?: string | null
    class?: string | null
    bare?: boolean
    /** Every package manager's version of an npm block, added at content build time. */
    variants?: Partial<Record<PackageManagerName, string>> | null
  }>(),
  { code: '', language: null, filename: null, highlights: () => [], meta: null, class: null, bare: false, variants: null },
)

const languageNames: Record<string, string> = {
  html: 'HTML',
  css: 'CSS',
  js: 'JavaScript',
  javascript: 'JavaScript',
  ts: 'TypeScript',
  typescript: 'TypeScript',
  vue: 'Vue',
  jsx: 'JSX',
  tsx: 'TSX',
  svelte: 'Svelte',
  json: 'JSON',
  jsonc: 'JSON',
  bash: 'Terminal',
  sh: 'Terminal',
  shell: 'Terminal',
  shellscript: 'Terminal',
  yaml: 'YAML',
  md: 'Markdown',
  diff: 'Diff',
}
const caption = computed(() => props.filename || (props.language ? (languageNames[props.language] ?? props.language) : ''))
const lineCount = computed(() => props.code.replace(/\n$/, '').split('\n').length)

const variants = computed(() => props.variants)
const { manager, numbered, setManager, setNumbered } = useCodePreferences()
const copied = computed(() => variants.value?.[manager.value] ?? props.code)
const pickManager = (event: Event) => setManager((event.target as HTMLSelectElement).value as PackageManagerName)

// Long blocks start as a window onto the code: still scrollable without script, expanded on request.
const collapseAfter = 28
const collapsible = computed(() => lineCount.value > collapseAfter)
const expanded = ref(false)
const wrapped = ref(false)
const codeId = useId()

// A scrollable block must be reachable by keyboard (axe: scrollable-region-focusable).
const pre = useTemplateRef<HTMLElement>('pre')
const scrollable = useOverflow(pre)
</script>

<template>
  <pre
    v-if="bare"
    ref="pre"
    :class="props.class"
    :data-language="language || undefined"
    :tabindex="scrollable ? 0 : undefined"
  ><slot /></pre>
  <figure
    v-else
    class="code-block"
    :data-language="language || undefined"
    :data-wrap="wrapped ? '' : undefined"
    :data-collapsed="collapsible && !expanded ? '' : undefined"
  >
    <figcaption v-if="caption" class="code-block-header">
      <span class="code-block-caption">{{ caption }}</span>
      <span v-if="lineCount > 1" class="code-block-count">{{ lineCount }} lines</span>
      <select v-if="variants" class="code-block-pm" aria-label="Package manager" :value="manager" @change="pickManager">
        <option v-for="name in packageManagers" :key="name" :value="name">{{ name }}</option>
      </select>
      <button
        v-if="lineCount > 3"
        type="button"
        class="code-block-lines"
        data-variant="ghost"
        data-size="sm"
        :aria-pressed="numbered"
        @click="setNumbered(!numbered)"
      >
        #<span class="visually-hidden"> Line numbers</span>
      </button>
      <button
        v-if="lineCount > 1"
        type="button"
        class="code-block-wrap"
        data-variant="ghost"
        data-size="sm"
        data-icon-only
        :aria-pressed="wrapped"
        aria-label="Wrap lines"
        data-hint="Wrap lines"
        @click="wrapped = !wrapped"
      >
        <SiteIcon name="wrap" />
      </button>
      <SiteCopyButton :code="copied" />
    </figcaption>
    <SiteCopyButton v-else :code="copied" class="code-block-copy" />
    <pre v-if="variants" ref="pre" :class="props.class" :tabindex="scrollable ? 0 : undefined"><code
      v-for="name in packageManagers"
      :key="name"
      class="pm-variant"
      :data-pm="name"
      translate="no"
    >{{ variants[name] }}</code></pre>
    <pre v-else :id="collapsible ? codeId : undefined" ref="pre" :class="props.class" :tabindex="scrollable || (collapsible && !expanded) ? 0 : undefined" translate="no"><slot /></pre>
    <button
      v-if="collapsible"
      type="button"
      class="code-block-expand"
      data-variant="ghost"
      data-size="sm"
      :aria-expanded="expanded"
      :aria-controls="codeId"
      @click="expanded = !expanded"
    >
      <SiteIcon name="chevron-down" />{{ expanded ? 'Show fewer lines' : `Show all ${lineCount} lines` }}
    </button>
  </figure>
</template>
