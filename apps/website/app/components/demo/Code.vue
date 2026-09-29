<script setup lang="ts">
// The source of a demo: a tab per file (APG tabs, automatic activation), a copy button, and long
// files clamped with a button that shows every line.
import { cloneVNode } from 'vue'
import type { CodeFile } from '~/utils/demo-files'

const props = defineProps<{ files: CodeFile[]; label?: string }>()

const selected = ref(0)
const expanded = ref(false)
const id = useId()
const tabs = useTemplateRef<HTMLButtonElement[]>('tabs')

const file = computed(() => props.files[selected.value] ?? props.files[0])
const lines = computed(() => file.value?.code.split('\n').length ?? 0)
const long = computed(() => lines.value > 16)

function select(index: number, focus = false) {
  selected.value = (index + props.files.length) % props.files.length
  if (focus) nextTick(() => tabs.value?.[selected.value]?.focus())
}

function onKeydown(event: KeyboardEvent) {
  const moves: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 }
  const rtl = getComputedStyle(event.currentTarget as Element).direction === 'rtl'
  if (event.key in moves) select(selected.value + (moves[event.key] ?? 0) * (rtl ? -1 : 1), true)
  else if (event.key === 'Home') select(0, true)
  else if (event.key === 'End') select(props.files.length - 1, true)
  else return
  event.preventDefault()
}

const render = (entry: CodeFile) => (entry.vnode ? cloneVNode(entry.vnode, { bare: true }) : null)
</script>

<template>
  <div v-if="files.length" class="demo-code" :data-clamped="long && !expanded ? '' : undefined">
    <div class="demo-code-header">
      <div v-if="files.length > 1" role="tablist" :aria-label="label ?? 'Files'" class="demo-code-tabs" @keydown="onKeydown">
        <button
          v-for="(entry, index) in files"
          :id="`${id}-tab-${index}`"
          ref="tabs"
          :key="entry.name + index"
          type="button"
          role="tab"
          :aria-selected="index === selected"
          :aria-controls="`${id}-panel-${index}`"
          :tabindex="index === selected ? 0 : -1"
          @click="select(index)"
        >
          {{ entry.name }}
        </button>
      </div>
      <span v-else class="demo-code-caption">{{ files[0]?.name }}</span>
      <SiteCopyButton v-if="file" :code="file.code" :label="`Copy ${file.name}`" />
    </div>
    <template v-for="(entry, index) in files" :key="entry.name + index">
      <div
        v-show="index === selected"
        :id="`${id}-panel-${index}`"
        class="demo-code-panel"
        :role="files.length > 1 ? 'tabpanel' : undefined"
        :aria-labelledby="files.length > 1 ? `${id}-tab-${index}` : undefined"
      >
        <component :is="render(entry)" v-if="entry.vnode" />
        <pre v-else><code>{{ entry.code }}</code></pre>
      </div>
    </template>
    <button v-if="long" type="button" class="demo-code-expand" :aria-expanded="expanded" @click="expanded = !expanded">
      <SiteIcon name="chevron-down" />
      <span>{{ expanded ? 'Show less' : `Show all ${lines} lines` }}</span>
    </button>
  </div>
</template>
