import { expect, test } from '@playwright/test';

test('configured base URL responds to an HTTP request', {
  tag: '@smoke',
}, async ({ request }) => {
  const response = await request.get('/');

  expect(response.ok(), 'GET / should return a successful HTTP response').toBe(
    true,
  );
});
