import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 180000,
  workers: 1,
  retries: 0,
  outputDir: process.env.GAMEOVER_E2E_ARTIFACTS || 'test-results',
  reporter: [['list']],
  expect: { timeout: 15000 },
  use: {
    baseURL: process.env.GAMEOVER_E2E_BASE_URL,
    channel: process.env.GAMEOVER_BROWSER_CHANNEL || undefined,
    viewport: { width: 1440, height: 1000 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
})
