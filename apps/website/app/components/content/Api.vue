<script setup lang="ts">
// ::api{tag="sheet-view"} — the element's API from the Custom Elements Manifest
// (tooling/generated/custom-elements.json, written by `pnpm manifest` from each schema.ts).
// Descriptions show wherever the manifest has them (a schema can describe commands, states and
// timelines too); a table whose entries have none drops its Description column.
interface Entry {
  name: string
  description?: string
  summary?: string
  type?: { text?: string }
  default?: string
  attribute?: string
  fieldName?: string
  reflects?: boolean
  readonly?: boolean
  kind?: string
  static?: boolean
  parameters?: { name: string; type?: { text?: string }; optional?: boolean; rest?: boolean }[]
  return?: { type?: { text?: string } }
}

interface Declaration {
  name: string
  tagName: string
  description?: string
  attributes?: Entry[]
  members?: Entry[]
  events?: Entry[]
  slots?: Entry[]
  cssParts?: Entry[]
  cssStates?: Entry[]
  cssProperties?: Entry[]
  commands?: Entry[]
  timelines?: Entry[]
  status?: string
  activate?: string
  role?: string
  formAssociated?: boolean
}

const props = defineProps<{ tag: string }>()
const { data } = await useFetch<{ manifest: boolean; declaration: Declaration | null }>(`/api/elements/${props.tag}`, {
  key: `api:${props.tag}`,
  default: () => ({ manifest: false, declaration: null }),
})
const element = computed(() => data.value.declaration)

const properties = computed(() => {
  const declaration = element.value
  if (!declaration) return []
  const fields = (declaration.members ?? []).filter((member) => member.kind === 'field' && !member.static)
  const named = new Set(fields.map((field) => field.name))
  const attributeOnly = (declaration.attributes ?? []).filter((attribute) => !named.has(attribute.fieldName ?? attribute.name))
  return [
    ...fields.map((field) => ({ ...field, attribute: field.attribute })),
    ...attributeOnly.map((attribute) => ({ ...attribute, attribute: attribute.name, property: false })),
  ]
})
const methods = computed(() => (element.value?.members ?? []).filter((member) => member.kind === 'method' && !member.static))
const signature = (method: Entry) =>
  `${method.name}(${(method.parameters ?? []).map((parameter) => `${parameter.rest ? '...' : ''}${parameter.name}${parameter.optional ? '?' : ''}${parameter.type?.text ? `: ${parameter.type.text}` : ''}`).join(', ')})${method.return?.type?.text ? `: ${method.return.type.text}` : ''}`

/** An entry's description: the manifest's `description`, else its `summary`. */
const describe = (entry: Entry) => (entry.description ?? entry.summary ?? '').trim()
const described = (entries: Entry[]) => entries.some((entry) => describe(entry) !== '')

const lists = computed(() => {
  const declaration = element.value
  if (!declaration) return []
  return [
    { id: 'events', title: 'Events', entries: declaration.events ?? [], format: (entry: Entry) => entry.name, type: true },
    { id: 'commands', title: 'Commands', entries: declaration.commands ?? [], format: (entry: Entry) => entry.name, type: false },
    { id: 'states', title: 'States', entries: declaration.cssStates ?? [], format: (entry: Entry) => `:state(${entry.name})`, type: false },
    { id: 'parts', title: 'Parts', entries: declaration.cssParts ?? [], format: (entry: Entry) => `::part(${entry.name})`, type: false },
    { id: 'css-variables', title: 'CSS variables', entries: declaration.cssProperties ?? [], format: (entry: Entry) => entry.name, type: false },
    { id: 'timelines', title: 'Timelines', entries: declaration.timelines ?? [], format: (entry: Entry) => entry.name, type: false },
    { id: 'slots', title: 'Slots', entries: declaration.slots ?? [], format: (entry: Entry) => (entry.name ? `slot="${entry.name}"` : 'default'), type: false },
  ]
    .filter((list) => list.entries.length)
    .map((list) => ({ ...list, described: described(list.entries) }))
})
</script>

<template>
  <div class="api">
    <aside v-if="!data.manifest" class="callout" data-tone="info" role="note">
      <SiteIcon name="info" />
      <p>The API reference comes from the Custom Elements Manifest, which isn’t generated yet. Run <code>pnpm manifest</code>, then reload.</p>
    </aside>
    <aside v-else-if="!element" class="callout" data-tone="info" role="note">
      <SiteIcon name="info" />
      <p><code>&lt;{{ tag }}&gt;</code> isn’t in the Custom Elements Manifest yet. Its API appears here once the element has a <code>schema.ts</code>.</p>
    </aside>
    <template v-else>
      <p class="api-summary">
        <code>&lt;{{ element.tagName }}&gt;</code> is the class <code>{{ element.name }}</code>.
        <template v-if="element.role"> Its default role is <code>{{ element.role }}</code>.</template>
        <template v-if="element.formAssociated"> It takes part in forms.</template>
        <template v-if="element.activate && element.activate !== 'connect'"> Its behavior loads on <code>{{ element.activate }}</code>.</template>
      </p>

      <section v-if="properties.length">
        <h3 id="api-properties">Attributes and properties</h3>
        <SiteScrollRegion label="Attributes and properties">
          <table class="reference-table">
            <thead>
              <tr>
                <th scope="col">Property</th>
                <th scope="col">Attribute</th>
                <th scope="col">Type</th>
                <th scope="col">Default</th>
                <th v-if="described(properties)" scope="col">Description</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="entry in properties" :key="entry.name">
                <th scope="row"><code v-if="entry.kind === 'field'">{{ entry.name }}</code><span v-else>—</span></th>
                <td>
                  <code v-if="entry.attribute">{{ entry.attribute }}</code><span v-else>—</span>
                  <span v-if="entry.reflects" class="badge" data-size="sm">reflects</span>
                  <span v-if="entry.readonly" class="badge" data-size="sm">read-only</span>
                </td>
                <td><code class="reference-type">{{ entry.type?.text ?? 'string' }}</code></td>
                <td><code v-if="entry.default">{{ entry.default }}</code><span v-else>—</span></td>
                <td v-if="described(properties)" class="reference-description">{{ describe(entry) }}</td>
              </tr>
            </tbody>
          </table>
        </SiteScrollRegion>
      </section>

      <section v-if="methods.length">
        <h3 id="api-methods">Methods</h3>
        <SiteScrollRegion label="Methods">
          <table class="reference-table">
            <thead>
              <tr>
                <th scope="col">Method</th>
                <th v-if="described(methods)" scope="col">Description</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="method in methods" :key="method.name">
                <th scope="row"><code>{{ signature(method) }}</code></th>
                <td v-if="described(methods)" class="reference-description">{{ describe(method) }}</td>
              </tr>
            </tbody>
          </table>
        </SiteScrollRegion>
      </section>

      <section v-for="list in lists" :key="list.id">
        <h3 :id="`api-${list.id}`">{{ list.title }}</h3>
        <SiteScrollRegion :label="list.title">
          <table class="reference-table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th v-if="list.type" scope="col">Type</th>
                <th v-if="list.described" scope="col">Description</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="entry in list.entries" :key="entry.name">
                <th scope="row"><code>{{ list.format(entry) }}</code></th>
                <td v-if="list.type"><code class="reference-type">{{ entry.type?.text ?? 'Event' }}</code></td>
                <td v-if="list.described" class="reference-description">{{ describe(entry) }}</td>
              </tr>
            </tbody>
          </table>
        </SiteScrollRegion>
      </section>
    </template>
  </div>
</template>
