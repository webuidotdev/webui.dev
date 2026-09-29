<script setup lang="ts">
// APG tabs with automatic activation. A synced set remembers the choice (localStorage) and
// updates every set with the same name.
import { cloneVNode, type VNode } from 'vue'

interface Item {
  label: string
  vnode: VNode
  code?: string
}

const props = defineProps<{ items: Item[]; sync?: string; label?: string }>()

const id = useId()
const local = ref<string>()
const synced = props.sync ? useState<string | undefined>(`tabs:${props.sync}`, () => undefined) : undefined
const choice = computed({
  get: () => (synced ? synced.value : local.value),
  set: (value) => {
    if (synced) synced.value = value
    else local.value = value
  },
})
const index = computed(() => Math.max(0, props.items.findIndex((item) => item.label === choice.value)))
const current = computed(() => props.items[index.value])
const tabs = useTemplateRef<HTMLButtonElement[]>('tabs')

onMounted(() => {
  if (!props.sync || synced?.value) return
  try {
    const stored = localStorage.getItem(`tabs:${props.sync}`)
    if (stored && props.items.some((item) => item.label === stored)) choice.value = stored
  } catch {
    // Storage unavailable: start from the first tab.
  }
})

function select(next: number, focus = false) {
  const count = props.items.length
  const item = props.items[(next + count) % count]
  if (!item) return
  choice.value = item.label
  if (props.sync) {
    try {
      localStorage.setItem(`tabs:${props.sync}`, item.label)
    } catch {
      // The choice lasts for this page.
    }
  }
  if (focus) nextTick(() => tabs.value?.[index.value]?.focus())
}

function onKeydown(event: KeyboardEvent) {
  const rtl = getComputedStyle(event.currentTarget as Element).direction === 'rtl'
  if (event.key === 'ArrowRight') select(index.value + (rtl ? -1 : 1), true)
  else if (event.key === 'ArrowLeft') select(index.value + (rtl ? 1 : -1), true)
  else if (event.key === 'Home') select(0, true)
  else if (event.key === 'End') select(props.items.length - 1, true)
  else return
  event.preventDefault()
}

const render = (item: Item) => (item.code === undefined ? cloneVNode(item.vnode) : cloneVNode(item.vnode, { bare: true }))
</script>

<template>
  <div v-if="items.length" class="tabs">
    <div class="tabs-header">
      <div role="tablist" class="tabs-list" :aria-label="label ?? 'Options'" @keydown="onKeydown">
        <button
          v-for="(item, i) in items"
          :id="`${id}-tab-${i}`"
          ref="tabs"
          :key="item.label + i"
          type="button"
          role="tab"
          :aria-selected="i === index"
          :aria-controls="`${id}-panel-${i}`"
          :tabindex="i === index ? 0 : -1"
          @click="select(i)"
        >
          {{ item.label }}
        </button>
      </div>
      <SiteCopyButton v-if="current?.code !== undefined" :code="current?.code ?? ''" />
    </div>
    <div
      v-for="(item, i) in items"
      v-show="i === index"
      :id="`${id}-panel-${i}`"
      :key="item.label + i"
      role="tabpanel"
      class="tabs-panel"
      :data-code="item.code !== undefined ? '' : undefined"
      :tabindex="item.code === undefined ? 0 : undefined"
      :aria-labelledby="`${id}-tab-${i}`"
    >
      <component :is="render(item)" />
    </div>
  </div>
</template>
