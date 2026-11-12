// The changelog as an Atom feed (/changelog.xml): one entry per release, each a "## " section of
// the changelog's Markdown, carried as text.

export interface FeedEntry {
  title: string
  /** The heading's anchor on the changelog page. */
  id: string
  content: string
}

/** Release sections from the changelog's Markdown: every `## ` heading and what follows it. */
export function releases(markdown: string): FeedEntry[] {
  return markdown
    .split(/^## /m)
    .slice(1)
    .map((section) => {
      const [heading = '', ...rest] = section.split('\n')
      const title = heading.trim()
      const id = title.toLowerCase().replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-')
      return { title, id, content: rest.join('\n').trim() }
    })
}

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

export function atomFeed(options: { site: string; title: string; subtitle: string; updated: string; entries: FeedEntry[] }) {
  const page = `${options.site}/changelog`
  const entries = options.entries.map((entry) =>
    [
      '  <entry>',
      `    <title>${escape(entry.title)}</title>`,
      `    <id>${page}#${entry.id}</id>`,
      `    <link href="${page}#${entry.id}"/>`,
      `    <updated>${options.updated}</updated>`,
      `    <content type="text">${escape(entry.content)}</content>`,
      '  </entry>',
    ].join('\n'),
  )
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom">',
    `  <title>${escape(options.title)}</title>`,
    `  <subtitle>${escape(options.subtitle)}</subtitle>`,
    `  <id>${page}</id>`,
    `  <link href="${page}"/>`,
    `  <link rel="self" type="application/atom+xml" href="${options.site}/changelog.xml"/>`,
    `  <updated>${options.updated}</updated>`,
    '  <author><name>webui.dev</name></author>',
    ...entries,
    '</feed>',
    '',
  ].join('\n')
}
