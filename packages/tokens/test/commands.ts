// Server-side command: emulates the media features the token variants respond to.
// Chromium goes through the DevTools protocol, which also covers
// prefers-reduced-transparency and a coarse pointer; other engines use Playwright's
// emulateMedia(). The command returns the features it could not emulate, so tests skip them.
/// <reference types="@vitest/browser-playwright" />
import type { CDPSession, Page } from 'playwright'
import type { BrowserCommand } from 'vitest/node'

// DevTools overrides live as long as their session, so each page keeps one open.
const sessions = new WeakMap<Page, Promise<CDPSession>>()

export interface MediaOptions {
  contrast?: 'more' | 'no-preference'
  forcedColors?: 'active' | 'none'
  reducedMotion?: 'reduce' | 'no-preference'
  reducedTransparency?: boolean
  coarsePointer?: boolean
}

export const emulateMedia: BrowserCommand<[options: MediaOptions], string[]> = async (ctx, options) => {
  const { contrast, forcedColors, reducedMotion, reducedTransparency = false, coarsePointer = false } = options
  if (ctx.project.config.browser.name !== 'chromium') {
    await ctx.page.emulateMedia({ contrast: contrast ?? null, forcedColors: forcedColors ?? null, reducedMotion: reducedMotion ?? null })
    return [reducedTransparency && 'prefers-reduced-transparency', coarsePointer && 'pointer'].filter((name) => typeof name === 'string')
  }
  if (!sessions.has(ctx.page)) sessions.set(ctx.page, ctx.context.newCDPSession(ctx.page))
  const session = await sessions.get(ctx.page)!
  // One call sets every feature: each call replaces the whole emulated list.
  await session.send('Emulation.setEmulatedMedia', {
    features: [
      { name: 'prefers-contrast', value: contrast ?? '' },
      { name: 'forced-colors', value: forcedColors ?? '' },
      { name: 'prefers-reduced-motion', value: reducedMotion ?? '' },
      { name: 'prefers-reduced-transparency', value: reducedTransparency ? 'reduce' : '' },
    ],
  })
  await session.send('Emulation.setTouchEmulationEnabled', { enabled: coarsePointer, maxTouchPoints: 1 })
  return []
}
