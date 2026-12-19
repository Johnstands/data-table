import { defineConfig } from '@playwright/test';

const fixture = (name: string, port: number) => ({
  command: 'npx vite',
  cwd: `fixtures/${name}`,
  url: `http://localhost:${port}/`,
  reuseExistingServer: false,
  timeout: 60_000,
});

export default defineConfig({
  testDir: 'fixtures',
  testMatch: '**/*.spec.ts',
  workers: 1,
  reporter: [['list']],
  use: { browserName: 'chromium', headless: true, viewport: { width: 1000, height: 700 } },
  webServer: [fixture('plain', 5191), fixture('tailwind4', 5192), fixture('mantine7', 5193)],
});
