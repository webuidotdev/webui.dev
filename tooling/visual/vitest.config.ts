// Visual regression: screenshots of the CSS kitchen sink (packages/css/test/kitchen-sink.html),
// section by section, in light and dark, compared with committed references (toMatchScreenshot).
//
// Rendering differs between operating systems, font stacks and engine builds, so references
// carry the engine and the platform in their names (`buttons-dark-chromium-darwin.png`,
// `…-chromium-linux.png`) and only Chromium runs. CI compares Linux references made in the
// pinned Playwright image; see the `visual` job in .github/workflows/ci.yml.
//
//   pnpm test:visual              compare with the references for this platform
//   pnpm test:visual --update     write new references; review them before committing
//
// It reads packages/css/dist, so build first (`pnpm build`). Not part of `pnpm test`.
import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'
import { browser } from '../test/config.ts'

export default defineConfig({
  root: import.meta.dirname,
  test: {
    name: 'visual',
    include: ['*.test.ts'],
    browser: {
      ...browser({ engines: ['chromium'] }),
      // The locale and time zone that page scripts and Intl see. Native date inputs still follow
      // the OS region format: one more reason the references are per platform.
      provider: playwright({ contextOptions: { locale: 'en-US', timezoneId: 'UTC' } }),
      // Tall enough for the longest section: an element screenshot can't go past the test frame.
      viewport: { width: 1280, height: 2400 },
      expect: {
        toMatchScreenshot: {
          comparatorName: 'pixelmatch',
          // Per-pixel color tolerance only: anti-aliasing is ignored, any other changed pixel fails.
          comparatorOptions: { threshold: 0.1, allowedMismatchedPixels: 0 },
        },
      },
    },
  },
})
