import base from './playwright.config';
import { defineConfig } from '@playwright/test';
// Own port and never reuse: other runs on this laptop serve a different build on 4173.
export default defineConfig({ ...base, use: { ...base.use, baseURL: 'http://localhost:4177' }, webServer: { command: 'node scripts/serve-web.mjs', url: 'http://localhost:4177', reuseExistingServer: false, timeout: 30_000, env: { PORT: '4177' } } });
