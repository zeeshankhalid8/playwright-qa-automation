import { createServer } from 'node:http';
import { once } from 'node:events';
import { expect, test } from '@playwright/test';
import {
  createAuthenticatedApiContext,
  createFileScopedTokenProvider,
  getApiAuthConfig,
  requestApiToken,
} from '../fixtures/api-auth';

async function withJsonServer(
  status: number,
  body: unknown,
  run: (
    baseURL: string,
    receivedRequest: {
      authorization: () => string | undefined;
      body: () => string;
      path: () => string | undefined;
    },
  ) => Promise<void>,
): Promise<void> {
  let authorization: string | undefined;
  let requestBody = '';
  let requestPath: string | undefined;
  const server = createServer((incoming, response) => {
    const chunks: Buffer[] = [];
    requestPath = incoming.url;
    authorization = incoming.headers.authorization;
    incoming.on('data', (chunk: Buffer) => chunks.push(chunk));
    incoming.on('end', () => {
      requestBody = Buffer.concat(chunks).toString('utf8');
      response.writeHead(status, { 'content-type': 'application/json' });
      response.end(JSON.stringify(body));
    });
  });

  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    throw new Error('Could not determine the local test server address.');
  }

  try {
    await run(`http://127.0.0.1:${address.port}`, {
      authorization: () => authorization,
      body: () => requestBody,
      path: () => requestPath,
    });
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

test('exchanges credentials for a token using configured request and response fields', async () => {
  await withJsonServer(
    200,
    { result: { token: 'test-bearer-token' } },
    async (baseURL, receivedRequest) => {
      const token = await requestApiToken(baseURL, {
        path: '/session',
        usernameField: 'email',
        passwordField: 'secret',
        tokenResponsePath: 'result.token',
        username: 'test-user',
        password: 'test-password',
      });

      expect(token).toBe('test-bearer-token');
      expect(receivedRequest.path()).toBe('/session');
      expect(JSON.parse(receivedRequest.body())).toEqual({
        email: 'test-user',
        secret: 'test-password',
      });
    },
  );
});

test('reports an unsuccessful API login without exposing the response body', async () => {
  await withJsonServer(401, { message: 'login rejected' }, async (baseURL) => {
    await expect(
      requestApiToken(baseURL, {
        path: '/session',
        usernameField: 'username',
        passwordField: 'password',
        tokenResponsePath: 'access_token',
        username: 'test-user',
        password: 'test-password',
      }),
    ).rejects.toThrow('API authentication failed with HTTP 401.');
  });
});

test('reports a successful login response without a token', async () => {
  await withJsonServer(200, { result: {} }, async (baseURL) => {
    await expect(
      requestApiToken(baseURL, {
        path: '/session',
        usernameField: 'username',
        passwordField: 'password',
        tokenResponsePath: 'result.access_token',
        username: 'test-user',
        password: 'test-password',
      }),
    ).rejects.toThrow(
      'API authentication response did not contain a token at "result.access_token".',
    );
  });
});

test('uses API-specific credentials when supplied and otherwise falls back to UI credentials', () => {
  expect(
    getApiAuthConfig({
      API_USERNAME: 'api-user',
      API_PASSWORD: 'api-password',
    }),
  ).toMatchObject({
    username: 'api-user',
    password: 'api-password',
  });

  expect(
    getApiAuthConfig({
      UI_USERNAME: 'ui-user',
      UI_PASSWORD: 'ui-password',
    }),
  ).toMatchObject({
    username: 'ui-user',
    password: 'ui-password',
  });

  expect(() =>
    getApiAuthConfig({
      API_USERNAME: 'api-user',
      UI_PASSWORD: 'ui-password',
    }),
  ).toThrow(
    'API_USERNAME and API_PASSWORD must both be set when using API-specific credentials.',
  );
});

test('sends the obtained token as a bearer authorization header', async () => {
  await withJsonServer(200, { ok: true }, async (baseURL, receivedRequest) => {
    const apiContext = await createAuthenticatedApiContext(
      baseURL,
      'test-bearer-token',
    );
    try {
      const response = await apiContext.get('/private');
      expect(response.ok()).toBe(true);
    } finally {
      await apiContext.dispose();
    }

    expect(receivedRequest.authorization()).toBe('Bearer test-bearer-token');
  });
});

test('caches a token separately for each API spec file', async () => {
  const acquisitions: string[] = [];
  const getToken = createFileScopedTokenProvider(async (baseURL) => {
    acquisitions.push(baseURL);
    return `token-${acquisitions.length}`;
  });

  const firstFileToken = await getToken('/tests/api/first.spec.ts', 'api');
  const reusedFirstFileToken = await getToken(
    '/tests/api/first.spec.ts',
    'api',
  );
  const secondFileToken = await getToken('/tests/api/second.spec.ts', 'api');

  expect(firstFileToken).toBe('token-1');
  expect(reusedFirstFileToken).toBe(firstFileToken);
  expect(secondFileToken).toBe('token-2');
  expect(acquisitions).toEqual(['api', 'api']);
});
