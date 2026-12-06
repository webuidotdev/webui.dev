// The site's pages in sidebar order (shared/navigation.ts), for llms.txt and llms-full.txt.
import type { H3Event } from 'h3'
import { queryCollection } from '@nuxt/content/server'
import type { LlmsIntro } from '#shared/llms'
import { outlineOf } from '#shared/llms'
import { buildNavigation, type DocEntry, type ElementEntry, type PatternEntry } from '#shared/navigation'

export async function siteOutline(event: H3Event) {
  const [docs, elements, patterns] = await Promise.all([
    queryCollection(event, 'docs').select('path', 'title', 'navTitle', 'order', 'badge', 'description').all(),
    queryCollection(event, 'elements').select('path', 'title', 'tag', 'category', 'status', 'description').all(),
    queryCollection(event, 'patterns').select('path', 'title', 'status', 'description').all(),
  ])
  const groups = buildNavigation(docs as DocEntry[], elements as ElementEntry[], patterns as PatternEntry[]) // explicit: optional columns
  // Element links read as their tag, as in the sidebar.
  const pages = [...docs, ...elements.map((element) => ({ ...element, title: `<${element.tag}>` })), ...patterns]
  return outlineOf(groups, pages)
}

export const llmsIntro: LlmsIntro = {
  name: 'webui.dev',
  description:
    'A complete web-native UI library (design system, layouts, components, elements, patterns, forms, gestures and WebMCP) built on the latest web platform: native HTML first (popover, dialog, invoker commands, anchor positioning, scroll snap, view transitions), with JavaScript only where the platform has a gap.',
  notes: [
    'Install with `npm install webui.dev`, or load `https://cdn.jsdelivr.net/npm/webui.dev@0/dist/css/index.css` and `https://cdn.jsdelivr.net/npm/webui.dev@0/dist/cdn/autoloader.js` from a CDN. Elements are plain tags without a prefix (`<sheet-view>`, `<combo-box>`); they render light DOM and carry no visual CSS, which comes from the design system.',
    'Patterns are copied into a project with `npx webui.dev add <name>`; the registry is at `https://webui.dev/r/index.json` in the shadcn registry format. Every page below is also served as Markdown at its address plus `.md`, and `https://webui.dev/llms-full.txt` holds all of them in one file. An MCP server at `https://webui.dev/mcp` lists, searches and reads the pages and returns pattern files.',
    'Before choosing an element, read the method: it picks a primitive from what the interface has to do (present, ask, offer, orient, focus, inform, manipulate, reveal, wait, permit), and every element and pattern page ends with when to use it, when not to, and the alternatives.',
  ],
}
