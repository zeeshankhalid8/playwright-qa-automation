import 'dotenv/config';
import { defineConfig, devices } from '@playwright/test';
import { env } from 'node:process';

const isCI = Boolean(env.CI);
const targetEnvironment = env.TARGET_ENV || 'development';
const environmentBaseURLs: Record<string, string | undefined> = {
  development: env.BASE_URL_DEVELOPMENT || 'https://playwright.dev',
  qa: env.BASE_URL_QA || undefined,
  staging: env.BASE_URL_STAGING || undefined,
  production: env.BASE_URL_PRODUCTION || undefined,
};
const baseURL = env.BASE_URL || environmentBaseURLs[targetEnvironment];

if (!baseURL) {
  throw new Error(
    `No base URL configured for TARGET_ENV="${targetEnvironment}". Set BASE_URL or configure the matching BASE_URL_<ENVIRONMENT> variable (development, qa, staging, production).`,
  );
}

const apiBaseURL = env.API_BASE_URL || baseURL;

export default defineConfig({
  testDir: './tests',

  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 1 : undefined,

  timeout: 30000,

  expect: {
    timeout: 10000,
  },

  reporter: [
    ['list'],
    [
      'html',
      {
        open: 'never',
        outputFolder: 'playwright-report',
      },
    ],
    [
      'junit',
      {
        outputFile: 'test-results/results.xml',
      },
    ],
  ],

  use: {
    baseURL,

    headless: true,

    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    trace: 'retain-on-failure',

    actionTimeout: 10000,
    navigationTimeout: 30000,
  },

  projects: [
    {
      name: 'api',
      testMatch: '**/api/**/*.spec.ts',
      use: { baseURL: apiBaseURL },
    },
    {
      name: 'chromium',
      testMatch: '**/ui/**/*.spec.ts',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      testMatch: '**/ui/**/*.spec.ts',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      testMatch: '**/ui/**/*.spec.ts',
      use: { ...devices['Desktop Safari'] },
    },
  ],
});
