import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { env } from 'node:process';
import { expect, test as setup } from '@playwright/test';
import { uiAuthStatePath } from '../fixtures/ui-auth-state';

setup('sign in and save shared UI storage state', async ({ page, baseURL }) => {
  const username = env.UI_USERNAME;
  const password = env.UI_PASSWORD;
  const successURL = env.UI_AUTH_SUCCESS_URL;

  if (!username || !password || !successURL) {
    throw new Error(
      'UI authentication requires UI_USERNAME, UI_PASSWORD, and UI_AUTH_SUCCESS_URL.',
    );
  }
  if (!baseURL) {
    throw new Error('A baseURL is required for UI authentication.');
  }

  const loginURL = new URL(env.UI_LOGIN_PATH || '/login', baseURL);
  await page.goto(loginURL.href);
  await page
    .getByLabel(env.UI_USERNAME_LABEL || 'Username', { exact: true })
    .fill(username);
  await page
    .getByLabel(env.UI_PASSWORD_LABEL || 'Password', { exact: true })
    .fill(password);
  await page
    .getByRole('button', {
      name: env.UI_LOGIN_BUTTON || 'Sign in',
      exact: true,
    })
    .click();

  await expect(page).toHaveURL(successURL);
  await mkdir(dirname(uiAuthStatePath), { recursive: true });
  await page.context().storageState({ path: uiAuthStatePath });
});
