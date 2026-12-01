// The data a page's Markdown reads (shared/markdown.ts): the manifest, the patterns, the token
// catalog and the platform features, each loaded only when the page uses it.
import type { H3Event } from 'h3'
import { queryCollection } from '@nuxt/content/server'
import { pageToMarkdown, type MarkdownPage, type PatternEntry, type Token } from '#shared/markdown'
import { readCachedJsonAsset } from './assets'
import { describeFeatures } from './features'
import { elementDeclarations } from './manifest'

function once<T>(load: () => Promise<T>) {
  let value: Promise<T> | undefined
  return () => (value ??= load())
}

export async function markdownOf(event: H3Event, page: MarkdownPage, kind: 'docs' | 'elements' | 'patterns') {
  return pageToMarkdown(page, kind, {
    site: useRuntimeConfig(event).public.site.url,
    declarations: (await elementDeclarations()) ?? [],
    patterns: once(
      async () =>
        (await queryCollection(event, 'patterns').select('path', 'title', 'description', 'pattern', 'categories', 'platform').order('title', 'ASC').all()) as unknown as PatternEntry[], // explicit: the collection's JSON columns
    ),
    tokens: once(async () => ((await readCachedJsonAsset<{ tokens?: Token[] }>('tokens', 'tokens.meta.json'))?.tokens ?? []).filter((token) => token.name && token.css)),
    features: async (ids, context) => (await describeFeatures(ids, context)).features,
  })
}
