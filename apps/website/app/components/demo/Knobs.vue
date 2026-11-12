<script setup lang="ts">
// Knobs for a live demo: one control per attribute in the element's Custom Elements Manifest
// entry, applied to the first <tag> in the demo's frame as a property, and a log of the events
// it fires. Booleans are switches, numbers number fields, unions of string literals selects,
// anything else a text field. The controls start from the live element's values on every load.
const props = defineProps<{
  tag: string
  /** The demo frame's document, once loaded. */
  frameDocument: () => Document | undefined
  /** Bumped by the demo on every frame load. */
  loads: number
}>()

interface Attribute {
  name: string
  fieldName?: string
  description?: string
  type?: { text?: string }
  default?: string
}

interface Knob {
  name: string
  field: string
  kind: 'boolean' | 'number' | 'choice' | 'text'
  options: string[]
  hint?: string
  /** The manifest's default, parsed: what an attribute-less element uses. */
  fallback: unknown
}

function parse(value?: string) {
  if (value === undefined) return undefined
  try {
    return JSON.parse(value)
  } catch {
    return value
  }
}

const { data } = await useFetch<{ declaration: { attributes?: Attribute[]; events?: { name: string }[] } | null }>(
  `/api/elements/${props.tag}`,
  { key: `element-api:${props.tag}`, default: () => ({ declaration: null }) },
)

/** Unions of string literals, such as `'start' | 'center'`, become a choice. */
function literals(type = '') {
  const parts = type.split('|').map((part) => part.trim())
  return parts.every((part) => /^'[^']*'$/.test(part)) ? parts.map((part) => part.slice(1, -1)) : []
}

const knobs = computed<Knob[]>(() =>
  (data.value.declaration?.attributes ?? [])
    // Names and labels identify the instance or carry text; they aren't behavior to explore.
    .filter((attribute) => attribute.fieldName && !/^(name|label|label-.+|value)$/.test(attribute.name))
    .map((attribute) => {
      const type = attribute.type?.text ?? ''
      const options = literals(type)
      const kind = type === 'boolean' ? 'boolean' : type === 'number' ? 'number' : options.length ? 'choice' : 'text'
      return { name: attribute.name, field: attribute.fieldName!, kind, options, hint: attribute.description, fallback: parse(attribute.default) }
    }),
)
const eventNames = computed(() => (data.value.declaration?.events ?? []).map((event) => event.name))

const values = reactive<Record<string, string | number | boolean>>({})
const log = ref<{ id: number; name: string; detail: string }[]>([])
let nextId = 0
let detach: (() => void) | undefined

const target = () => props.frameDocument()?.querySelector<HTMLElement>(props.tag) ?? undefined

function read(element: HTMLElement) {
  const live = element as unknown as Record<string, unknown> // explicit: element properties by name
  for (const knob of knobs.value) {
    const value = live[knob.field] ?? knob.fallback
    if (knob.kind === 'boolean') values[knob.name] = Boolean(value)
    else if (knob.kind === 'number') values[knob.name] = typeof value === 'number' && Number.isFinite(value) ? value : ''
    else values[knob.name] = value == null ? '' : String(value)
  }
}

function set(knob: Knob, value: string | number | boolean) {
  values[knob.name] = value
  const element = target() as unknown as Record<string, unknown> | undefined // explicit: property by name
  if (!element) return
  element[knob.field] = knob.kind === 'number' ? (value === '' ? null : Number(value)) : value
}

function describe(detail: unknown) {
  if (detail == null) return ''
  try {
    return JSON.stringify(detail, (_, value) => (value instanceof Node ? `<${value.nodeName.toLowerCase()}>` : value))
  } catch {
    return String(detail)
  }
}

async function attach() {
  detach?.()
  const element = target()
  if (!element) return
  const controller = new AbortController()
  detach = () => controller.abort()
  read(element)
  // Lazy elements define themselves after the frame loads: read the upgraded values again.
  await element.ownerDocument.defaultView?.customElements.whenDefined(props.tag)
  if (controller.signal.aborted) return
  read(element)
  for (const name of eventNames.value) {
    element.addEventListener(
      name,
      (event) => {
        log.value = [{ id: nextId++, name, detail: describe((event as CustomEvent).detail) }, ...log.value].slice(0, 6)
      },
      { signal: controller.signal },
    )
  }
}

watch(() => props.loads, () => nextTick(attach))
onBeforeUnmount(() => detach?.())

const id = useId()
</script>

<template>
  <section v-if="knobs.length || eventNames.length" class="demo-knobs" :aria-labelledby="`${id}-title`">
    <h3 :id="`${id}-title`" class="visually-hidden">Properties of &lt;{{ tag }}&gt;</h3>
    <div class="demo-knobs-controls">
      <label v-for="knob in knobs" :key="knob.name" class="demo-knob" :data-kind="knob.kind" :title="knob.hint">
        <code class="demo-knob-name">{{ knob.name }}</code>
        <input
          v-if="knob.kind === 'boolean'"
          type="checkbox"
          role="switch"
          :checked="Boolean(values[knob.name])"
          @change="set(knob, ($event.target as HTMLInputElement).checked)"
        >
        <input
          v-else-if="knob.kind === 'number'"
          type="number"
          inputmode="decimal"
          :value="values[knob.name]"
          @change="set(knob, ($event.target as HTMLInputElement).value)"
        >
        <select v-else-if="knob.kind === 'choice'" :value="values[knob.name]" @change="set(knob, ($event.target as HTMLSelectElement).value)">
          <option v-for="option in knob.options" :key="option" :value="option">{{ option || '(none)' }}</option>
        </select>
        <input
          v-else
          type="text"
          spellcheck="false"
          autocapitalize="off"
          autocomplete="off"
          translate="no"
          :value="values[knob.name]"
          @change="set(knob, ($event.target as HTMLInputElement).value)"
        >
      </label>
    </div>
    <div v-if="eventNames.length" class="demo-events">
      <p class="demo-events-title">Events</p>
      <ol v-if="log.length" role="list" class="demo-events-list">
        <li v-for="entry in log" :key="entry.id">
          <code>{{ entry.name }}</code>
          <span v-if="entry.detail" class="demo-events-detail" translate="no">{{ entry.detail }}</span>
        </li>
      </ol>
      <p v-else class="demo-events-empty">Interact with the demo to see <code v-for="(name, index) in eventNames" :key="name">{{ name }}{{ index < eventNames.length - 1 ? ', ' : '' }}</code>.</p>
    </div>
  </section>
</template>
