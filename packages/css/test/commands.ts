// Server-side command: emulates the media features the CSS responds to. Chromium goes through
// the DevTools protocol (which also covers a coarse pointer); other engines use Playwright's
// emulateMedia(). Returns the features it could not emulate, so tests skip them.
/// <reference types="@vitest/browser-playwright" />
import type { CDPSession, Page } from 'playwright'
import type { BrowserCommand } from 'vitest/node'

// DevTools overrides live as long as their session, so each page keeps one open.
const sessions = new WeakMap<Page, Promise<CDPSession>>()

export interface MediaOptions {
  reducedMotion?: 'reduce' | 'no-preference'
  forcedColors?: 'active' | 'none'
  colorScheme?: 'light' | 'dark'
  coarsePointer?: boolean
}

export const emulateMedia: BrowserCommand<[options: MediaOptions], string[]> = async (ctx, options) => {
  const { reducedMotion, forcedColors, colorScheme, coarsePointer = false } = options
  if (ctx.project.config.browser.name !== 'chromium') {
    await ctx.page.emulateMedia({ reducedMotion: reducedMotion ?? null, forcedColors: forcedColors ?? null, colorScheme: colorScheme ?? null })
    return coarsePointer ? ['pointer'] : []
  }
  if (!sessions.has(ctx.page)) sessions.set(ctx.page, ctx.context.newCDPSession(ctx.page))
  const session = await sessions.get(ctx.page)!
  // One call sets every feature: each call replaces the whole emulated list.
  await session.send('Emulation.setEmulatedMedia', {
    features: [
      { name: 'prefers-reduced-motion', value: reducedMotion ?? '' },
      { name: 'forced-colors', value: forcedColors ?? '' },
      { name: 'prefers-color-scheme', value: colorScheme ?? '' },
    ],
  })
  await session.send('Emulation.setTouchEmulationEnabled', { enabled: coarsePointer, maxTouchPoints: 1 })
  return []
}
