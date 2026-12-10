import {
  request,
  test as base,
  type APIRequestContext,
} from '@playwright/test';
import { env } from 'node:process';
import { runApiCleanups } from './api-cleanup';

type Fixtures = {
  authenticatedRequest: APIRequestContext;
  registerApiCleanup: (
    cleanup: (api: APIRequestContext) => Promise<void>,
  ) => void;
};

export const test = base.extend<Fixtures>({
  authenticatedRequest: async ({ baseURL }, use) => {
    const token = env.API_TOKEN;
    if (!token) {
      throw new Error(
        'API_TOKEN is required when using authenticatedRequest. Set it in .env or your CI secret store.',
      );
    }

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
