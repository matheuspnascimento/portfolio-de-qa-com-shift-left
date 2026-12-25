import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';
import { ADMIN } from './utils/env.js';

const port = process.env.E2E_PORT || '4300';
const externalUrl = process.env.BASE_URL;
const baseURL = externalUrl ? `${externalUrl.replace(/\/+$/, '')}/` : `http://localhost:${port}/`;

export default defineConfig({
  testDir: './specs',
  outputDir: './test-results',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
    ['junit', { outputFile: 'reports/junit.xml' }],
  ],
  use: {
    baseURL,
    testIdAttribute: 'data-testid',
    locale: 'pt-BR',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'mobile-chrome', use: { ...devices['Pixel 7'] } },
  ],
  webServer: externalUrl
    ? undefined
    : {
        command: 'node src/server.js',
        cwd: fileURLToPath(new URL('../../app', import.meta.url)),
        env: {
          PORT: port,
          ENABLE_TEST_SUPPORT: 'true',
          ADMIN_EMAIL: ADMIN.email,
          ADMIN_PASSWORD: ADMIN.password,
        },
        url: `${baseURL}api/health`,
        reuseExistingServer: false,
      },
});
