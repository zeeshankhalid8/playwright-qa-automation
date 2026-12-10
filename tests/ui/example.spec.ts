import { test, expect } from '@playwright/test';

test('homepage title includes Playwright', { tag: '@smoke' }, async ({
  page,
}) => {
  await page.goto('/', { waitUntil: 'commit' });

  await expect(page).toHaveTitle(/Playwright/);
});

test('Get started link opens the Installation page', async ({ page }) => {
  await page.goto('/', { waitUntil: 'commit' });

  await page.getByRole('link', { name: 'Get started' }).click();

  await expect(page).toHaveURL(/\/docs\/intro\/?$/);
  await expect(
    page.getByRole('heading', { name: 'Installation' }),
  ).toBeVisible();
});
