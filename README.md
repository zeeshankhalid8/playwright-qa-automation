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

The default `BASE_URL` points to the Playwright documentation, which is the site
used by the sample tests. To configure it locally, copy `.env.example` to `.env`
and set `BASE_URL`. The configuration loads `.env` automatically; environment
variables already set in the shell take precedence.

```dotenv
BASE_URL=https://playwright.dev
```

The sample tests expect the Playwright documentation's title, “Get started”
link, and Installation heading. If you point `BASE_URL` at another application,
update those sample assertions to match that application's expected behavior.

No credentials or other secrets are required by the sample tests. Keep real
credentials out of `.env.example` and source control; use your CI platform's
secret store if future tests need them. The repository ignores `.env` files.

## Running tests

```sh
npm test                 # Run tests in Chromium, Firefox, and WebKit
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

Playwright writes the HTML report to `playwright-report/` and JUnit results to
`test-results/results.xml`. Failure screenshots, videos, and traces are also
retained for diagnosis. GitHub Actions runs the quality checks and tests for
pushes and pull requests targeting `main`; the workflow can also be dispatched
manually.

## Test conventions

- Put browser tests in `tests/ui/` and API tests in `tests/api/`. Playwright
  runs API specs once in the `api` project and UI specs in Chromium, Firefox,
  and WebKit.
- Prefer user-facing locators such as `getByRole`.
- Use Playwright web-first assertions, which retry until they pass or time out.
- Keep each test independent; avoid shared mutable test state and fixed sleeps.
- Add page objects or shared fixtures only when they remove meaningful
  duplication or encapsulate repeated setup.
