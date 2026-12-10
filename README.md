# Playwright Test Automation

A TypeScript-based Playwright starter for browser and API test automation.

## Prerequisites

- Node.js 22 or later
- npm

## Setup

Install the project dependencies and Playwright browsers:

```sh
npm run setup
```

To set up dependencies and browsers and then immediately run the tests:

```sh
npm run setup:test
```

`playwright.config.ts` is the single place where Playwright's `baseURL` is
resolved. The default development URL points to the Playwright documentation,
which is the site used by the sample tests. To configure environment-specific
URLs locally, copy `.env.example` to `.env` and set `TARGET_ENV` plus the
matching URL. Supported environments are `development`, `qa`, `staging`, and
`production`.

```dotenv
TARGET_ENV=qa
BASE_URL_QA=https://qa.example.com
```

For one-off runs, `BASE_URL` overrides the selected environment URL:

```sh
BASE_URL=https://preview.example.com npm test
```

In CI, set `TARGET_ENV` and the matching `BASE_URL_<ENVIRONMENT>` variable in
the workflow or repository variables. Shell and CI variables take precedence
over values loaded from `.env`. If a selected environment has no URL configured,
Playwright exits with an explicit configuration error.

If the API is hosted separately from the UI, set `API_BASE_URL`; otherwise API
tests inherit the selected `baseURL`.

```dotenv
BASE_URL_QA=https://qa.example.com
API_BASE_URL=https://api.qa.example.com
```

The sample tests expect the Playwright documentation's title, “Get started”
link, and Installation heading. If you point `BASE_URL` at another application,
update those sample assertions to match that application's expected behavior.

Web UI login is optional and disabled by default. To enable it, set
`UI_AUTH_ENABLED=true`, configure the login page, accessible field labels,
submit button, and successful post-login URL, then set `UI_USERNAME` and
`UI_PASSWORD`. The values in `.env.example` are fake placeholders and will not
log in to any real site.

```dotenv
UI_AUTH_ENABLED=true
UI_LOGIN_PATH=/login
UI_USERNAME_LABEL=Username
UI_PASSWORD_LABEL=Password
UI_LOGIN_BUTTON=Sign in
UI_AUTH_SUCCESS_URL=**/dashboard
UI_USERNAME=your-test-user
UI_PASSWORD=your-test-password
```

The `auth-setup` project in `tests/auth/auth.setup.ts` signs in once, saves
Playwright storage state to the ignored `playwright/.auth/user.json`, and makes
that state available to all UI browser projects. This saves cookies and
localStorage; it does not save sessionStorage. The default UI tests do not use
login. Update the accessible labels and success URL pattern to match your app.

For CI, set `UI_AUTH_ENABLED` and the non-secret login settings as GitHub
repository variables, and add `UI_USERNAME` and `UI_PASSWORD` as repository
secrets. Forked pull requests do not receive these secrets, so authenticated
tests need a trusted CI run with secret access.

Authenticated API tests use the same `UI_USERNAME` and `UI_PASSWORD` credentials
to request a bearer token. Configure the API login endpoint and response format
if they differ from the defaults:

```dotenv
API_AUTH_PATH=/auth/login
API_AUTH_USERNAME_FIELD=username
API_AUTH_PASSWORD_FIELD=password
API_AUTH_TOKEN_RESPONSE_PATH=access_token
```

The default login request posts `{ "username": "...", "password": "..." }` to
`API_AUTH_PATH` and reads `access_token` from the JSON response. The response
path supports dot notation, such as `data.accessToken`. Store real credentials
in your ignored local `.env` or as GitHub Actions secrets named `UI_USERNAME`
and `UI_PASSWORD`; never commit them. The bearer token is held in memory and
cached separately for each API spec file. It is not written to disk. UI login
and API token exchange are independent: API tests can use these credentials
even when `UI_AUTH_ENABLED` is false.

## Running tests

```sh
npm test                 # Run API tests and UI tests in all three browsers
npm run test:smoke       # Run @smoke API and Chromium tests
npm run test:chromium    # Run only in Chromium
npm run test:firefox     # Run only in Firefox
npm run test:webkit      # Run only in WebKit
npm run test:headed      # Run with visible browser windows
npm run test:debug       # Run with Playwright Inspector
npm run test:ui          # Open Playwright UI mode
```

On Linux, if browser system dependencies are missing, install them with:

```sh
npx playwright install --with-deps
```

## Add your first test

Create UI specs in `tests/ui/<feature>.spec.ts` and API specs in
`tests/api/<feature>.spec.ts`. Playwright discovers files ending in
`.spec.ts`. Replace the example paths and expected content with your
application's real behavior.

Tag only representative, fast checks with `@smoke`; the pull-request job runs
tagged API checks and Chromium UI checks. Untagged tests still run in the full
suite on pushes to `main` and manual workflow dispatch.

```ts
import { expect, test } from '@playwright/test';

test('important page is available', { tag: '@smoke' }, async ({ page }) => {
  await page.goto('/important-page');
  await expect(
    page.getByRole('heading', { name: 'Important page' }),
  ).toBeVisible();
});
```

For an API smoke check, add a spec under `tests/api/` and use the built-in
`request` fixture, which uses `API_BASE_URL` when configured:

```ts
import { expect, test } from '@playwright/test';

test('health endpoint responds', { tag: '@smoke' }, async ({ request }) => {
  const response = await request.get('/api/health');
  expect(response.status()).toBe(200);
});
```

Replace `/api/health` and the expected response with the target application's
actual API contract.

For authenticated API tests, import `test` and `expect` from
`../fixtures/api.fixture` and use the `authenticatedRequest` fixture. It
exchanges the configured credentials for a bearer token and reuses that token
for tests in the same spec file. Use the built-in `request` fixture for APIs
that do not require authentication.

## Quality checks and reports

```sh
npm run check            # Lint, formatting check, and TypeScript check
npm run lint             # Run Biome lint checks
npm run format:check     # Verify formatting without changing files
npm run format           # Format supported project files
npm run typecheck        # Run the TypeScript compiler without emitting files
npm run report           # Open the latest HTML report
```

Pull requests targeting `main` run code quality checks and the small API/Chromium
smoke set. Pushes to `main` and manual workflow dispatch run the full
Chromium/Firefox/WebKit suite. Configure optional GitHub repository variables
named `TARGET_ENV`, `BASE_URL`, `BASE_URL_<ENVIRONMENT>`, and `API_BASE_URL` to
select the target. Configure API login using the `API_AUTH_*` repository
variables. For UI login, use the `UI_AUTH_ENABLED`, `UI_AUTH_SUCCESS_URL`, and
`UI_LOGIN_*` repository variables and `UI_USERNAME` / `UI_PASSWORD` secrets.
Those same credentials are used by authenticated API specs. Unset URL variables
use the development default or API fallback. JUnit results are published as
workflow check annotations as well as uploaded with the HTML report and failure
evidence.
JUnit check annotations are skipped for pull requests from forks because those
workflows do not receive a write-enabled token; the XML remains in the uploaded
test-results artifact.

Playwright writes the HTML report to `playwright-report/` and JUnit results to
`test-results/results.xml`. Failure screenshots, videos, and traces are also
retained for diagnosis. Workflow artifacts are retained for 7 days. Their
access follows the repository and workflow-run permissions; check repository
visibility and access settings before running tests with sensitive data.
Prefer synthetic test accounts and data, and never print tokens or include
credentials in test data. Traces and screenshots can contain page content and
request details, so review them before sharing.

## Troubleshooting

- **Browser executable missing:** run `npx playwright install`; on Linux, use
  `npx playwright install --with-deps`.
- **Base URL configuration error:** check that `TARGET_ENV` is one of
  `development`, `qa`, `staging`, or `production`, and that its matching
  `BASE_URL_<ENVIRONMENT>` is set. `BASE_URL` can override it for one run.
  `API_BASE_URL` is optional and falls back to the selected UI base URL.
- **API authentication fails:** confirm `UI_USERNAME` and `UI_PASSWORD` are set,
  then match `API_AUTH_PATH`, `API_AUTH_USERNAME_FIELD`,
  `API_AUTH_PASSWORD_FIELD`, and `API_AUTH_TOKEN_RESPONSE_PATH` to the API's
  login contract. The API login endpoint must return a JSON bearer token.
- **UI authentication fails:** confirm `UI_AUTH_ENABLED=true`, provide the
  username and password, and match `UI_LOGIN_PATH`, the accessible field
  labels, submit button name, and `UI_AUTH_SUCCESS_URL` to the application.
  The sample credentials are fake placeholders.
- **Test failure:** inspect the HTML report and trace in `playwright-report/`
  or download the workflow's test-results artifact.

## Test conventions

- Put browser tests in `tests/ui/` and API tests in `tests/api/`. Playwright
  runs API specs once in the `api` project and UI specs in Chromium, Firefox,
  and WebKit.
- The starter API spec is a connectivity smoke check against `GET /` at the
  configured `baseURL`; replace it with assertions for the target application's
  actual API endpoints as those become available.
- For UI authentication, enable `UI_AUTH_ENABLED` to run the shared login
  setup. UI specs automatically use the saved state; they do not need to
  repeat login code in each file.
- Use `tests/fixtures/api.fixture.ts` for optional credential-based bearer-token
  authentication and cleanup registration in authenticated API specs.
  `authenticatedRequest` obtains and caches a token in memory for that spec
  file; `registerApiCleanup` uses the same authenticated request context. Register
  cleanup immediately after extracting the created resource ID and before
  further assertions; callbacks run in reverse order after the test, and
  cleanup errors fail the test. For example:

  ```ts
  const created = await authenticatedRequest.post('/api/items', {
    data: { name: 'temporary item' },
  });
  const { id } = (await created.json()) as { id: string };

  registerApiCleanup(async (api) => {
    const response = await api.delete(`/api/items/${id}`);
    expect(response.ok()).toBe(true);
  });

  expect(created.status()).toBe(201);
  ```
- Prefer user-facing locators such as `getByRole`.
- Use Playwright web-first assertions, which retry until they pass or time out.
- Keep each test independent; avoid shared mutable test state and fixed sleeps.
- Add page objects or shared fixtures only when they remove meaningful
  duplication or encapsulate repeated setup.
