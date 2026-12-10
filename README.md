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

The sample tests expect the Playwright documentation's title, “Get started”
link, and Installation heading. If you point `BASE_URL` at another application,
update those sample assertions to match that application's expected behavior.

`API_TOKEN` is optional and is only required by tests that use the authenticated
API fixture. Set it in your ignored local `.env`, or store it as a GitHub Actions
secret named `API_TOKEN`. Never put credentials in `.env.example` or commit
them.

## Running tests

```sh
npm test                 # Run API tests and UI tests in all three browsers
npm run test:smoke       # Run @smoke API and Chromium tests
npm run test:full        # Run the complete cross-browser suite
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

## Quality checks and reports

```sh
npm run check            # Lint, formatting check, and TypeScript check
npm run lint             # Run Biome lint checks
npm run format:check     # Verify formatting without changing files
npm run format           # Format supported project files
npm run typecheck        # Run the TypeScript compiler without emitting files
npm run report           # Open the latest HTML report
```

Pull requests targeting `main` run code quality checks and the API/Chromium
smoke tests. Pushes to `main` and manual workflow dispatch run the complete
Chromium, Firefox, and WebKit suite. Configure optional GitHub repository
variables named `TARGET_ENV`, `BASE_URL`, and `BASE_URL_<ENVIRONMENT>` to select
the target; unset variables use the development default. Both workflows upload
HTML reports, JUnit results, and available failure evidence to artifacts.

Playwright writes the HTML report to `playwright-report/` and JUnit results to
`test-results/results.xml`. Failure screenshots, videos, and traces are also
retained for diagnosis.

## Test conventions

- Put browser tests in `tests/ui/` and API tests in `tests/api/`. Playwright
  runs API specs once in the `api` project and UI specs in Chromium, Firefox,
  and WebKit.
- The starter API spec is a connectivity smoke check against `GET /` at the
  configured `baseURL`; replace it with assertions for the target application's
  actual API endpoints as those become available.
- Use `tests/fixtures/api.fixture.ts` for optional Bearer-token authentication
  and cleanup registration in authenticated API specs. Register cleanup
  immediately after creating data; callbacks run in reverse order after the
  test, and cleanup errors fail the test. For example:

  ```ts
  const created = await authenticatedRequest.post('/api/items', {
    data: { name: 'temporary item' },
  });
  expect(created.ok()).toBe(true);
  const { id } = (await created.json()) as { id: string };

  registerApiCleanup(async (api) => {
    const response = await api.delete(`/api/items/${id}`);
    expect(response.ok()).toBe(true);
  });
  ```
- Prefer user-facing locators such as `getByRole`.
- Use Playwright web-first assertions, which retry until they pass or time out.
- Keep each test independent; avoid shared mutable test state and fixed sleeps.
- Add page objects or shared fixtures only when they remove meaningful
  duplication or encapsulate repeated setup.
