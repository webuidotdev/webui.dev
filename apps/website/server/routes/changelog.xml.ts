// /changelog.xml: the changelog as an Atom feed, one entry per release. Prerendered.
import { queryCollection } from '@nuxt/content/server'
import { atomFeed, releases } from '#shared/feed'
import type { MarkdownPage } from '#shared/markdown'
import { markdownOf } from '../utils/markdown'
import { pageSource } from '../utils/sources'

export default defineEventHandler(async (event) => {
  const site = useRuntimeConfig(event).public.site.url
  const page = await queryCollection(event, 'docs').path('/changelog').first()
  if (!page) throw createError({ statusCode: 404, statusMessage: 'No changelog' })
  const markdown = await markdownOf(event, page as unknown as MarkdownPage, 'docs') // explicit: the collections share these fields
  setResponseHeader(event, 'content-type', 'application/atom+xml; charset=utf-8')
  return atomFeed({
    site,
    title: 'webui.dev changelog',
    subtitle: page.description ?? '',
    updated: pageSource('/changelog')?.updated ?? new Date().toISOString(),
    entries: releases(markdown),
  })
})
