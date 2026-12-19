import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: '**/*.bench.ts',
  timeout: 300_000,
  workers: 1,
  reporter: [['list']],
  use: { browserName: 'chromium', headless: true },
  webServer: {
    command: 'npx vite build --config vite.config.ts && npx vite preview --config vite.config.ts',
    url: 'http://localhost:5181/',
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
