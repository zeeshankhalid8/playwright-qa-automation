import { test as base, type APIRequestContext } from '@playwright/test';
import {
  createAuthenticatedApiContext,
  getFileScopedApiToken,
} from './api-auth';
import {
  assertApiResponseMatchesOpenApi,
  type ApiContractResponse,
} from './api-contract';
import { runApiCleanups } from './api-cleanup';

type ApiResponseValidator = (
  operationId: string,
  response: ApiContractResponse,
) => Promise<void>;

type Fixtures = {
  apiBaseUrl: string;
  apiToken: string;
  validateApiResponse: ApiResponseValidator;
  authenticatedRequest: APIRequestContext;
  registerApiCleanup: (
    cleanup: (api: APIRequestContext) => Promise<void>,
  ) => void;
};

export const test = base.extend<Fixtures>({
  apiBaseUrl: async ({ baseURL }, use) => {
    if (!baseURL) {
      throw new Error('An API base URL is required for API tests.');
    }
    await use(baseURL);
  },
  apiToken: async ({ apiBaseUrl }, use, testInfo) => {
    await use(await getFileScopedApiToken(testInfo.file, apiBaseUrl));
  },
  validateApiResponse: async (_options, use) => {
    await use((operationId, response) =>
      assertApiResponseMatchesOpenApi(operationId, response),
    );
  },
  authenticatedRequest: async ({ apiBaseUrl, apiToken }, use) => {
    const apiContext = await createAuthenticatedApiContext(
      apiBaseUrl,
      apiToken,
    );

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
