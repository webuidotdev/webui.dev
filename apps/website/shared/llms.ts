// llms.txt (https://llmstxt.org): the site's pages in sidebar order, each linked to its Markdown
// twin, and llms-full.txt: every page's Markdown in that order, one file.
import type { NavGroup } from './navigation'

export interface OutlinePage {
  title: string
  path: string
  description?: string
}

export interface OutlineGroup {
  title: string
  pages: OutlinePage[]
}

/** Groups whose pages go under "Optional": an agent short on context may skip them. */
const optionalGroups = new Set(['Project'])

/** The sidebar's groups with the pages that have a Markdown twin (Vue-only pages have none). */
export function outlineOf(groups: NavGroup[], pages: OutlinePage[]): OutlineGroup[] {
  const byPath = new Map(pages.map((page) => [page.path, page]))
  return groups
    .map((group) => ({
      title: group.title,
      pages: group.sections.flatMap((section) =>
        section.items.flatMap((item) => {
          const page = byPath.get(item.path)
          return page ? [{ ...page, title: item.fullTitle ?? page.title }] : []
        }),
      ),
    }))
    .filter((group) => group.pages.length)
}

/** A link label that is a lone tag (`<sheet-view>`) reads as code, not as HTML. */
const label = (title: string) => (/^<[a-z][\w-]*>$/.test(title) ? `\`${title}\`` : title.replace(/[[\]]/g, '\\$&'))

/** A description as one line of text, with tags kept as text. */
const summary = (text: string) => text.replace(/\s+/g, ' ').trim().replace(/<(?=[a-z/!])/gi, '\\<')

const line = (site: string, page: OutlinePage) => `- [${label(page.title)}](${site}${page.path}.md)${page.description ? `: ${summary(page.description)}` : ''}`

export interface LlmsIntro {
  name: string
  description: string
  /** Paragraphs after the summary: what an agent needs before it reads any page. */
  notes: string[]
}

export function llmsIndex(site: string, intro: LlmsIntro, outline: OutlineGroup[]) {
  const main = outline.filter((group) => !optionalGroups.has(group.title))
  const optional = outline.filter((group) => optionalGroups.has(group.title))
  const sections = [
    `# ${intro.name}`,
    `> ${intro.description}`,
    ...intro.notes,
    ...main.map((group) => `## ${group.title}\n\n${group.pages.map((page) => line(site, page)).join('\n')}`),
    optional.length ? `## Optional\n\n${optional.flatMap((group) => group.pages.map((page) => line(site, page))).join('\n')}` : '',
  ]
  return `${sections.filter(Boolean).join('\n\n')}\n`
}

/** Every page's Markdown, each after a line naming its address, in outline order. */
export function llmsFull(site: string, intro: LlmsIntro, pages: { path: string; markdown: string }[]) {
  const head = `# ${intro.name}\n\n> ${intro.description}\n\n${intro.notes.join('\n\n')}`
  const body = pages.map((page) => `<!-- Source: ${site}${page.path} -->\n\n${page.markdown.trim()}`)
  return `${[head, ...body].join('\n\n---\n\n')}\n`
}

/** An overview page (/elements, /patterns) as Markdown: its title, lead and the pages it lists. */
export function overviewMarkdown(site: string, page: { title: string; description: string }, pages: OutlinePage[]) {
  return `# ${page.title}\n\n> ${summary(page.description)}\n\n${pages.map((entry) => line(site, entry)).join('\n')}\n`
}
