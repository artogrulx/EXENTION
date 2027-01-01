import { defineConfig } from '@playwright/test';

const port = 8137;
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${port}/EXENTION/`,
    channel: 'chromium',
    locale: 'en-US',
    viewport: { width: 1360, height: 820 },
    trace: 'on-first-retry',
  },
  webServer: { command: `node tests/server.js ${port}`, port, reuseExistingServer: !process.env.CI },
});
