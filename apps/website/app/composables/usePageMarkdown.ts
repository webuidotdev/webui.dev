// The page's Markdown twin, `/<page>.md` (server/middleware/markdown.ts): prerendered with the
// page, and announced with <link rel="alternate" type="text/markdown"> for agents that look.
export function usePageMarkdown() {
  const route = useRoute()
  const href = computed(() => `${route.path.replace(/\/$/, '')}.md`)
  prerenderRoutes(href.value)
  useHead({ link: [{ rel: 'alternate', type: 'text/markdown', href }] })
  return href
}
