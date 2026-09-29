<script setup lang="ts">
// "On this page": the page's h2 and h3 headings. The link for the section in view is marked with
// aria-current: natively through scroll-target-group and :target-current where supported
// (Chromium), otherwise from the scroll position.
interface TocLink {
  id: string
  text: string
  depth: number
  children?: TocLink[]
}

const props = defineProps<{ links: TocLink[]; inline?: boolean }>()

const ids = computed(() => props.links.flatMap((link) => [link.id, ...(link.children ?? []).map((child) => child.id)]))
const current = ref<string>()
const list = useTemplateRef('list')
let cleanup = () => {}
onBeforeUnmount(() => cleanup())

onMounted(() => {
  if (CSS.supports('scroll-target-group: auto')) {
    // The browser tracks the target; mirror it into aria-current for assistive technology.
    const sync = () => (current.value = list.value?.querySelector<HTMLAnchorElement>('a:target-current')?.hash.slice(1))
    sync()
    addEventListener('scrollend', sync, { passive: true })
    cleanup = () => removeEventListener('scrollend', sync)
    return
  }
  let frame = 0
  const offset = () => Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingBlockStart) || 80
  const update = () => {
    frame = 0
    const line = offset() + 8
    let found: string | undefined
    for (const id of ids.value) {
      const heading = document.getElementById(id)
      if (!heading) continue
      if (heading.getBoundingClientRect().top <= line) found = id
      else break
    }
    // At the very bottom, the last section is the one being read.
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) found = ids.value.at(-1)
    current.value = found
  }
  const onScroll = () => {
    if (!frame) frame = requestAnimationFrame(update)
  }
  update()
  addEventListener('scroll', onScroll, { passive: true })
  addEventListener('resize', onScroll, { passive: true })
  cleanup = () => {
    removeEventListener('scroll', onScroll)
    removeEventListener('resize', onScroll)
    cancelAnimationFrame(frame)
  }
})
</script>

<template>
  <details v-if="inline && links.length" class="toc-inline">
    <summary>On this page</summary>
    <ul role="list">
      <li v-for="link in links" :key="link.id">
        <a :href="`#${link.id}`">{{ link.text }}</a>
        <ul v-if="link.children?.length" role="list">
          <li v-for="child in link.children" :key="child.id">
            <a :href="`#${child.id}`">{{ child.text }}</a>
          </li>
        </ul>
      </li>
    </ul>
  </details>
  <nav v-else-if="links.length" class="toc" aria-labelledby="toc-title">
    <p id="toc-title" class="toc-title">On this page</p>
    <ul ref="list" role="list" class="toc-list">
      <li v-for="link in links" :key="link.id">
        <a :href="`#${link.id}`" :aria-current="current === link.id ? 'true' : undefined">{{ link.text }}</a>
        <ul v-if="link.children?.length" role="list">
          <li v-for="child in link.children" :key="child.id">
            <a :href="`#${child.id}`" :aria-current="current === child.id ? 'true' : undefined">{{ child.text }}</a>
          </li>
        </ul>
      </li>
    </ul>
  </nav>
</template>
