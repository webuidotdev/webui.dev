// End-to-end tests against the playground (apps/playground): desktop Chromium, Firefox and
// WebKit, plus phone emulation for Chrome (Android) and Safari (iOS).
// Locally the dev server is started (or reused); in CI the playground is built and previewed.
// UI_PLAYGROUND_TEMPLATE=1 adds the template element's page.
import { defineConfig, devices } from '@playwright/test'

const port = 4173
const ci = Boolean(process.env.CI)

export default defineConfig({
  testDir: 'apps/playground/e2e',
  outputDir: 'test-results/e2e',
  fullyParallel: true,
  forbidOnly: ci,
  retries: ci ? 2 : 0,
  workers: ci ? 2 : undefined,
  reporter: ci ? [['github'], ['html', { open: 'never', outputFolder: 'playwright-report' }]] : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'mobile-chrome', use: { ...devices['Pixel 7'] } },
    { name: 'mobile-safari', use: { ...devices['iPhone 15'] } },
  ],
  webServer: {
    command: ci
      ? `pnpm --filter playground build && pnpm --filter playground preview --port ${port} --strictPort`
      : `pnpm --filter playground dev --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !ci,
    timeout: 120_000,
  },
})
