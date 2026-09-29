<script setup lang="ts">
// ::anatomy — the markup an element expects: the annotated HTML inside, and its parts, from
// `parts` or from the element's schema (`anatomy` in the manifest):
//
//   ::anatomy{tag="sheet-view"}
//   ```html
//   <dialog>          <!-- native modality, commands and focus -->
//     <sheet-view>    <!-- gestures and detents -->
//       <article>…</article>
//   ```
//   ::
interface Part {
  name?: string
  part?: string
  selector?: string
  required?: boolean
  description?: string
}

const props = withDefaults(defineProps<{ tag?: string; parts?: Part[] }>(), { tag: undefined, parts: () => [] })

const { data } = await useAsyncData(
  `anatomy:${props.tag ?? ''}`,
  async () => {
    if (!props.tag) return [] as Part[]
    const response = await $fetch<{ declaration: { anatomy?: Part[] } | null }>(`/api/elements/${props.tag}`)
    return response.declaration?.anatomy ?? []
  },
  { default: () => [] as Part[] },
)

const list = computed(() => (props.parts.length ? props.parts : data.value).map((part) => ({ ...part, label: part.name ?? part.part ?? '' })))
</script>

<template>
  <div class="anatomy">
    <div class="anatomy-code"><slot /></div>
    <dl v-if="list.length" class="anatomy-parts">
      <div v-for="part in list" :key="part.label" class="anatomy-part">
        <dt>
          <code>{{ part.label }}</code>
          <span class="badge" data-size="sm" :data-tone="part.required ? 'accent' : undefined">{{ part.required ? 'Required' : 'Optional' }}</span>
        </dt>
        <dd>
          <template v-if="part.description">{{ part.description }}</template>
          <template v-if="part.selector"> Found with <code>{{ part.selector }}</code>.</template>
        </dd>
      </div>
    </dl>
  </div>
</template>
