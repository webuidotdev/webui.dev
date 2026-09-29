<script setup lang="ts">
// Fenced code blocks: a header with the file name (or language) and a copy button. Syntax
// colors come from design tokens (shared/code-theme.ts). `bare` renders only the <pre>, for
// components that frame code themselves (::demo, ::tabs).
const props = withDefaults(
  defineProps<{
    code?: string
    language?: string | null
    filename?: string | null
    highlights?: number[]
    meta?: string | null
    class?: string | null
    bare?: boolean
  }>(),
  { code: '', language: null, filename: null, highlights: () => [], meta: null, class: null, bare: false },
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
  <figure v-else class="code-block" :data-language="language || undefined">
    <figcaption v-if="caption" class="code-block-header">
      <span class="code-block-caption">{{ caption }}</span>
      <SiteCopyButton :code="code" />
    </figcaption>
    <SiteCopyButton v-else :code="code" class="code-block-copy" />
    <pre ref="pre" :class="props.class" :tabindex="scrollable ? 0 : undefined"><slot /></pre>
  </figure>
</template>
