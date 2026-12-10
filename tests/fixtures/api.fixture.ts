import {
  request,
  test as base,
  type APIRequestContext,
} from '@playwright/test';
import { getFileScopedApiToken } from './api-auth';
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

    const apiContext = await request.newContext({
      baseURL,
      extraHTTPHeaders: {
        Authorization: `Bearer ${token}`,
      },
    });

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
