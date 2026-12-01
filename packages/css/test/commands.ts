// Server-side command: emulates the media features the CSS responds to. Chromium goes through
// the DevTools protocol (which also covers a coarse pointer); other engines use Playwright's
// emulateMedia(). Returns the features it could not emulate, so tests skip them.
/// <reference types="@vitest/browser-playwright" />
import type { CDPSession, Page } from 'playwright'
import type { BrowserCommand } from 'vitest/node'

// DevTools overrides live as long as their session, so each page keeps one open.
const sessions = new WeakMap<Page, Promise<CDPSession>>()
// Pages with touch emulation on. It is turned off only after a coarse-pointer test: turning it
// off restores the machine's own pointer, which on a CI runner without a mouse is (pointer: none).
const touching = new WeakSet<Page>()

export interface MediaOptions {
  reducedMotion?: 'reduce' | 'no-preference'
  forcedColors?: 'active' | 'none'
  colorScheme?: 'light' | 'dark'
  coarsePointer?: boolean
}

export const emulateMedia: BrowserCommand<[options: MediaOptions], string[]> = async (ctx, options) => {
  const { reducedMotion, forcedColors, colorScheme, coarsePointer = false } = options
  if (ctx.project.config.browser.name !== 'chromium') {
    // Playwright's defaults, not null: null means the machine's own settings (reduced motion in WebKit on a CI runner).
    await ctx.page.emulateMedia({ reducedMotion: reducedMotion ?? 'no-preference', forcedColors: forcedColors ?? 'none', colorScheme: colorScheme ?? 'light' })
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
  if (coarsePointer !== touching.has(ctx.page)) {
    await session.send('Emulation.setTouchEmulationEnabled', { enabled: coarsePointer, maxTouchPoints: 1 })
    if (coarsePointer) touching.add(ctx.page)
    else touching.delete(ctx.page)
  }
  return []
}
