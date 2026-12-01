// While prerendering, a page names files it links to through metadata: its Markdown twin
// (<link rel="alternate" type="text/markdown">) and its social card (og:image under /_og/s/).
// prerenderRoutes() should hand these to the crawler, but with `nuxt build` on Nuxt 4.6 the hints
// never reach it (`nuxt generate` is fine). This plugin reads them from the finished HTML and adds
// them to the x-nitro-prerender header the crawler follows. Remove it when prerenderRoutes()
// works in builds again; until then the build lists a route twice at worst, which is harmless.
const markdown = /<link\b[^>]*\btype="text\/markdown"[^>]*\bhref="([^"]+)"/i
const card = /<meta\b[^>]*\bproperty="og:image"[^>]*\bcontent="([^"]+)"/i
const decoder = new TextDecoder()

export default defineNitroPlugin((nitro) => {
  nitro.hooks.hook('beforeResponse', (event, response) => {
    if (!import.meta.prerender || !getRequestHeader(event, 'x-nitro-prerender')) return
    const body = response?.body
    const html = typeof body === 'string' ? body : body instanceof Uint8Array ? decoder.decode(body) : undefined
    if (!html?.includes('<html')) return
    const site = useRuntimeConfig(event).public.site.url
    const paths = [markdown.exec(html)?.[1], card.exec(html)?.[1]]
      .filter((href): href is string => Boolean(href))
      .map((href) => (href.startsWith(site) ? href.slice(site.length) : href))
      .filter((path) => path.startsWith('/') && (path.endsWith('.md') || path.startsWith('/_og/s/')))
    if (paths.length) appendResponseHeader(event, 'x-nitro-prerender', paths.map((path) => encodeURIComponent(path)).join(', '))
  })
})
