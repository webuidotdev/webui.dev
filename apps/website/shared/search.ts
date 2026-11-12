// A plain ranking of page sections for a query, for the MCP search tool: every word must appear,
// and matches in titles count more than matches in text.

export interface SearchSection {
  id: string
  title: string
  titles: string[]
  content: string
}

export function rankSections<T extends SearchSection>(sections: T[], query: string, limit = 8): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  return sections
    .map((section) => {
      const title = [section.title, ...section.titles].join(' ').toLowerCase()
      const text = section.content.toLowerCase()
      let score = 0
      for (const word of words) {
        if (title.includes(word)) score += 3
        else if (text.includes(word)) score += 1
        else return { section, score: 0 }
      }
      return { section, score }
    })
    .filter((entry) => entry.score > 0)
    .toSorted((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.section)
}
