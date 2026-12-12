import 'dotenv/config';
import { defineConfig, devices } from '@playwright/test';
import { env } from 'node:process';
import { uiAuthStatePath } from './tests/fixtures/ui-auth-state';

const isCI = Boolean(env.CI);
const ciWorkers = Number(env.CI_WORKERS || 2);
if (isCI && (!Number.isSafeInteger(ciWorkers) || ciWorkers < 1)) {
  throw new Error('CI_WORKERS must be a positive whole number.');
}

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

const apiBaseURL =
  env.API_BASE_URL ||
  (targetEnvironment === 'production'
    ? env.API_BASE_URL_PRODUCTION
    : undefined) ||
  baseURL;

function getOrigin(value: string, settingName: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${settingName} must be a valid absolute URL.`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`${settingName} must use HTTP or HTTPS.`);
  }
  return url.origin;
}

const productionOrigins = new Set(
  [env.BASE_URL_PRODUCTION, env.API_BASE_URL_PRODUCTION]
    .filter((url): url is string => Boolean(url))
    .map((url) => getOrigin(url, 'Production base URLs')),
);
const usesProductionOrigin = [baseURL, apiBaseURL].some((url) =>
  productionOrigins.has(getOrigin(url, 'Selected base URLs')),
);
const isProductionTarget =
  targetEnvironment === 'production' || usesProductionOrigin;

if (isProductionTarget && env.ALLOW_PRODUCTION_TESTS !== 'true') {
  throw new Error(
    'Refusing to run tests against production. Set ALLOW_PRODUCTION_TESTS=true only for approved, non-destructive runs.',
  );
}

const uiAuthEnabled = env.UI_AUTH_ENABLED === 'true';

if (
  uiAuthEnabled &&
  (!env.UI_USERNAME || !env.UI_PASSWORD || !env.UI_AUTH_SUCCESS_URL)
) {
  throw new Error(
    'UI_AUTH_ENABLED=true requires UI_USERNAME, UI_PASSWORD, and UI_AUTH_SUCCESS_URL.',
  );
}

export default defineConfig({
  testDir: './tests',

  fullyParallel: true,
  forbidOnly: isCI,
  failOnFlakyTests: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? ciWorkers : undefined,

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
      fullyParallel: false,
      use: { baseURL: apiBaseURL },
    },
    ...(uiAuthEnabled
      ? [
          {
            name: 'auth-setup',
            testMatch: '**/auth.setup.ts',
            use: {
              ...devices['Desktop Chrome'],
              storageState: undefined,
            },
          },
        ]
      : []),
    {
      name: 'chromium',
      testMatch: '**/ui/**/*.spec.ts',
      ...(uiAuthEnabled ? { dependencies: ['auth-setup'] } : {}),
      use: {
        ...devices['Desktop Chrome'],
        ...(uiAuthEnabled ? { storageState: uiAuthStatePath } : {}),
      },
    },
    {
      name: 'firefox',
      testMatch: '**/ui/**/*.spec.ts',
      ...(uiAuthEnabled ? { dependencies: ['auth-setup'] } : {}),
      use: {
        ...devices['Desktop Firefox'],
        ...(uiAuthEnabled ? { storageState: uiAuthStatePath } : {}),
      },
    },
    {
      name: 'webkit',
      testMatch: '**/ui/**/*.spec.ts',
      ...(uiAuthEnabled ? { dependencies: ['auth-setup'] } : {}),
      use: {
        ...devices['Desktop Safari'],
        ...(uiAuthEnabled ? { storageState: uiAuthStatePath } : {}),
      },
    },
  ],
});
