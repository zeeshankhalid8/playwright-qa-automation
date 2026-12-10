import {
  request,
  test as base,
  type APIRequestContext,
} from '@playwright/test';
import { env } from 'node:process';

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
    await use((cleanup) => cleanups.push(cleanup));

    const errors: unknown[] = [];
    for (const cleanup of cleanups.reverse()) {
      try {
        await cleanup(authenticatedRequest);
      } catch (error) {
        errors.push(error);
      }
    }

    if (errors.length > 0) {
      throw new AggregateError(
        errors,
        'One or more test cleanup actions failed.',
      );
    }
  },
});

export { expect } from '@playwright/test';
