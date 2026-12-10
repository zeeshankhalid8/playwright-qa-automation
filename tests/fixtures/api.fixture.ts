import { test as base, type APIRequestContext } from '@playwright/test';
import {
  createAuthenticatedApiContext,
  getFileScopedApiToken,
} from './api-auth';
import { runApiCleanups } from './api-cleanup';

type Fixtures = {
  authenticatedRequest: APIRequestContext;
  registerApiCleanup: (
    cleanup: (api: APIRequestContext) => Promise<void>,
  ) => void;
};

export const test = base.extend<Fixtures>({
  authenticatedRequest: async ({ baseURL }, use, testInfo) => {
    if (!baseURL) {
      throw new Error(
        'An API base URL is required to authenticate API requests.',
      );
    }
    const token = await getFileScopedApiToken(testInfo.file, baseURL);

    const apiContext = await createAuthenticatedApiContext(baseURL, token);

    try {
      await use(apiContext);
    } finally {
      await apiContext.dispose();
    }
  },
  registerApiCleanup: async ({ authenticatedRequest }, use) => {
    const cleanups: Array<(api: APIRequestContext) => Promise<void>> = [];
    try {
      await use((cleanup) => cleanups.push(cleanup));
    } finally {
      await runApiCleanups(cleanups, authenticatedRequest);
    }
  },
});

export { expect } from '@playwright/test';
