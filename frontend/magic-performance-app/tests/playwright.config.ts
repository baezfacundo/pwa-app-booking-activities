import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';

// Node 22: conserva las variables ya definidas en la terminal o en CI.
const envFile = fileURLToPath(new URL('../.env.e2e.local', import.meta.url));
if (existsSync(envFile)) {
  loadEnvFile(envFile);
}

export default defineConfig({
  testDir: '.',
  testMatch: ['**/*.spec.ts'],
  reporter: 'list',
  timeout: 30_000,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    headless: true,
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 4173',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
