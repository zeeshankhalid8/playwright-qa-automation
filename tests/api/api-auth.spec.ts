import { createServer, type Server } from 'node:http';
import { once } from 'node:events';
import { expect, test } from '@playwright/test';
import {
  createFileScopedTokenProvider,
  requestApiToken,
} from '../fixtures/api-auth';

test('exchanges credentials for a token using the configured request and response fields', async () => {
  let receivedBody = '';
  const server: Server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => chunks.push(chunk));
    request.on('end', () => {
      receivedBody = Buffer.concat(chunks).toString('utf8');
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ result: { token: 'test-bearer-token' } }));
    });
  });

  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Could not determine the local test server address.');
  }

  try {
    const token = await requestApiToken(`http://127.0.0.1:${address.port}`, {
      path: '/session',
      usernameField: 'email',
      passwordField: 'secret',
      tokenResponsePath: 'result.token',
      username: 'test-user',
      password: 'test-password',
    });

    expect(token).toBe('test-bearer-token');
    expect(JSON.parse(receivedBody)).toEqual({
      email: 'test-user',
      secret: 'test-password',
    });
  } finally {
    server.close();
    await once(server, 'close');
  }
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
