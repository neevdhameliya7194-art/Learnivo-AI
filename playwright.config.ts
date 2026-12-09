import { defineConfig } from '@playwright/test';

// Browser tests of the production web build (PWA). Run: npm run test:e2e
// Uses the Chrome installed on this computer, so no browser download is needed.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173',
    channel: 'chrome',
    serviceWorkers: 'allow',
    viewport: { width: 400, height: 860 },
    // Most tests check content, so they run with motion reduced (as many students set it);
    // tests/e2e/polish.spec.ts turns motion back on to check the animations themselves.
    reducedMotion: 'reduce',
  },
  webServer: {
    command: 'node scripts/serve-web.mjs',
    url: 'http://localhost:4173',
    reuseExistingServer: true,
    timeout: 30_000,
  },
});
