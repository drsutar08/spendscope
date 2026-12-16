import { defineConfig, devices } from '@playwright/test';

// Smoke tests against the production build, served under the same sub-path as GitHub Pages.
// Run `npm run web:build` first, then `npm run e2e`.
const BASE = '/spendscope/';

export default defineConfig({
  testDir: '.',
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never', outputFolder: '../playwright-report' }]] : 'list',
  outputDir: '../test-results',
  use: { baseURL: `http://localhost:4173${BASE}`, trace: 'retain-on-failure', acceptDownloads: true },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npx vite preview --port 4173 --strictPort --base ${BASE}`,
    cwd: '../apps/web',
    url: `http://localhost:4173${BASE}`,
    reuseExistingServer: !process.env.CI,
  },
});
