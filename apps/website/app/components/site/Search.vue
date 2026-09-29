<script setup lang="ts">
// Documentation search: a modal <dialog> opened by any invoker (the header button, ⌘K or Ctrl+K,
// and /). The index loads on first use. The input is an APG combobox over a listbox of links.
// Opening and closing never animate: it is used many times a day and from the keyboard.
interface Section {
  id: string
  title: string
  titles: string[]
  level: number
  content: string
}

interface Segment {
  text: string
  match: boolean
}

interface Result {
  id: string
  title: string
  trail: string
  excerpt: Segment[]
}

const dialog = useTemplateRef('dialog')
const input = useTemplateRef('input')
const query = ref('')
const sections = shallowRef<Section[]>()
const failed = ref(false)
const active = ref(0)
const listId = useId()
const optionId = (index: number) => `${listId}-option-${index}`

const suggestions = [
  { title: 'Get started', path: '/getting-started' },
  { title: 'Install', path: '/getting-started/installation' },
  { title: 'Tokens', path: '/design-system/tokens' },
  { title: 'CSS components', path: '/design-system/components' },
  { title: 'Patterns', path: '/patterns' },
  { title: 'Support policy', path: '/guides/support-policy' },
]

let loading: Promise<void> | undefined
function load() {
  loading ??= $fetch<Section[]>('/api/search.json')
    .then((data) => {
      sections.value = data
    })
    .catch(() => {
      failed.value = true
      loading = undefined
    })
  return loading
}

/**
 * Lowercase and without accents, keeping every UTF-16 offset, so matches found in the folded
 * text can be sliced out of the original.
 */
function foldChar(char: string) {
  const lower = char.toLowerCase()
  if (lower.length !== char.length) return char
  return lower.length === 1 ? lower.normalize('NFD').charAt(0) || lower : lower
}
const fold = (text: string) => Array.from(text, foldChar).join('')

/** Text split around the query words, for <mark>. */
function highlight(text: string, words: string[]): Segment[] {
  if (!words.length) return [{ text, match: false }]
  const folded = fold(text)
  const ranges: [number, number][] = []
  for (const word of words) {
    let index = folded.indexOf(word)
    while (index !== -1) {
      ranges.push([index, index + word.length])
      index = folded.indexOf(word, index + word.length)
    }
  }
  ranges.sort((a, b) => a[0] - b[0])
  const segments: Segment[] = []
  let cursor = 0
  for (const [start, end] of ranges) {
    if (start < cursor) continue
    if (start > cursor) segments.push({ text: text.slice(cursor, start), match: false })
    segments.push({ text: text.slice(start, end), match: true })
    cursor = end
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), match: false })
  return segments
}

/** About 140 characters around the first match. */
function excerpt(content: string, words: string[]) {
  const text = content.replace(/\s+/g, ' ').trim()
  const folded = fold(text)
  const first = Math.min(...words.map((word) => folded.indexOf(word)).filter((index) => index >= 0))
  if (!Number.isFinite(first)) return highlight(text.slice(0, 140) + (text.length > 140 ? '…' : ''), words)
  const start = Math.max(0, first - 40)
  const slice = text.slice(start, start + 140)
  return highlight(`${start > 0 ? '…' : ''}${slice}${start + 140 < text.length ? '…' : ''}`, words)
}

const results = computed<Result[]>(() => {
  const words = fold(query.value).split(/\s+/).filter(Boolean)
  if (!words.length || !sections.value) return []
  const scored: { section: Section; score: number }[] = []
  for (const section of sections.value) {
    const title = fold(section.title)
    const trail = fold(section.titles.join(' '))
    const content = fold(section.content)
    let score = 0
    for (const word of words) {
      if (title.startsWith(word)) score += 14
      else if (title.includes(word)) score += 10
      else if (trail.includes(word)) score += 4
      else if (content.includes(word)) score += 1
      else {
        score = 0
        break
      }
    }
    if (score > 0) scored.push({ section, score: score + (section.level === 1 ? 3 : 0) })
  }
  return scored
    .toSorted((a, b) => b.score - a.score || a.section.title.length - b.section.title.length)
    .slice(0, 12)
    .map(({ section }) => ({
      id: section.id,
      title: section.title,
      trail: section.titles.join(' › '),
      excerpt: excerpt(section.content, words),
    }))
})

watch(results, () => (active.value = 0))

// Announced after typing pauses, so screen readers aren't flooded.
const status = ref('')
let timer: ReturnType<typeof setTimeout> | undefined
watch([results, query, sections], () => {
  clearTimeout(timer)
  timer = setTimeout(() => {
    if (!query.value.trim()) status.value = ''
    else if (!sections.value) status.value = failed.value ? 'Search is unavailable.' : 'Loading the search index.'
    else if (results.value.length === 0) status.value = `No results for “${query.value.trim()}”.`
    else status.value = `${results.value.length} ${results.value.length === 1 ? 'result' : 'results'}.`
  }, 400)
})

function close() {
  dialog.value?.close()
}

async function open(result: Result | undefined) {
  if (!result) return
  close()
  await navigateTo(result.id)
}

function onKeydown(event: KeyboardEvent) {
  const count = results.value.length
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    if (!count) return
    event.preventDefault()
    const step = event.key === 'ArrowDown' ? 1 : -1
    active.value = (active.value + step + count) % count
    document.getElementById(optionId(active.value))?.scrollIntoView({ block: 'nearest' })
  } else if (event.key === 'Enter' && !event.isComposing) {
    event.preventDefault()
    open(results.value[active.value])
  } else if (event.key === 'Escape' && !event.isComposing) {
    // One press closes, instead of first clearing the search field; the query stays for next time.
    event.preventDefault()
    close()
  }
}

function onToggle(event: Event) {
  if ((event as ToggleEvent).newState !== 'open') return
  load()
  input.value?.select()
}
</script>

<template>
  <dialog
    id="search"
    ref="dialog"
    class="search-dialog"
    closedby="any"
    aria-label="Search the documentation"
    @focusin="load"
    @toggle="onToggle"
  >
    <search class="search-box">
      <SiteIcon name="search" class="search-box-icon" />
      <input
        ref="input"
        v-model="query"
        type="search"
        role="combobox"
        aria-label="Search the documentation"
        aria-autocomplete="list"
        :aria-expanded="results.length > 0"
        :aria-controls="listId"
        :aria-activedescendant="results.length ? optionId(active) : undefined"
        placeholder="Search"
        enterkeyhint="go"
        autocomplete="off"
        spellcheck="false"
        autofocus
        @keydown="onKeydown"
      >
      <button type="button" class="search-close" data-variant="ghost" data-size="sm" commandfor="search" command="close">
        <span>Close</span>
      </button>
    </search>

    <div class="search-body">
      <ul v-show="results.length" :id="listId" role="listbox" aria-label="Results" class="search-results">
        <li
          v-for="(result, index) in results"
          :id="optionId(index)"
          :key="result.id"
          role="option"
          :aria-selected="index === active"
          @pointermove="active = index"
        >
          <NuxtLink :to="result.id" tabindex="-1" @click="close">
            <span v-if="result.trail" class="search-result-trail">{{ result.trail }}</span>
            <span class="search-result-title">{{ result.title }}</span>
            <span v-if="result.excerpt.length" class="search-result-excerpt">
              <template v-for="(segment, i) in result.excerpt" :key="i">
                <mark v-if="segment.match">{{ segment.text }}</mark>
                <template v-else>{{ segment.text }}</template>
              </template>
            </span>
          </NuxtLink>
        </li>
      </ul>

      <div v-if="!query.trim()" class="search-empty">
        <p class="search-empty-title">Jump to</p>
        <ul role="list" class="search-suggestions">
          <li v-for="suggestion in suggestions" :key="suggestion.path">
            <NuxtLink :to="suggestion.path" @click="close">
              <SiteIcon name="arrow-right" />
              {{ suggestion.title }}
            </NuxtLink>
          </li>
        </ul>
      </div>
      <p v-else-if="failed" class="search-empty">Search is unavailable right now. Reload the page to try again.</p>
      <p v-else-if="!sections" class="search-empty">Loading…</p>
      <p v-else-if="!results.length" class="search-empty">
        No results for “{{ query.trim() }}”. Try a shorter or different word.
      </p>
    </div>

    <footer class="search-footer" aria-hidden="true">
      <span><kbd>↑</kbd><kbd>↓</kbd> to move</span>
      <span><kbd>↵</kbd> to open</span>
      <span><kbd>esc</kbd> to close</span>
    </footer>
    <p role="status" class="visually-hidden">{{ status }}</p>
  </dialog>
</template>
