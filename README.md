# Playwright Test Automation

A TypeScript starter framework for browser-based UI and HTTP API automation
using Playwright.

## Prerequisites

- Node.js 22 or later
- npm

## Quick start

Copy `.env.example` to `.env`, choose a safe test environment, and install
dependencies and browsers:

```sh
cp .env.example .env
npm run setup
npm test
```

Set `TARGET_ENV` to `development`, `qa`, `staging`, or `production`, then
configure the matching `BASE_URL_<ENVIRONMENT>` value. `BASE_URL` overrides
that selection for a one-off run. The API project uses `API_BASE_URL` when set;
otherwise it uses `API_BASE_URL_PRODUCTION` for production or the selected UI
base URL for other environments.

```dotenv
TARGET_ENV=qa
BASE_URL_QA=https://qa.example.test
API_BASE_URL=https://api.qa.example.test
```

The development URL defaults to `https://playwright.dev`. Set real test
credentials only in your ignored `.env` file or GitHub Actions secrets. Never
commit credentials or use real customer data.

## Tests and reports

- Add UI tests under `tests/ui/` and API tests under `tests/api/`.
- Generate a typed API client from an OpenAPI 2.0/3.0 document with
  `npm run api:generate` after setting `OPENAPI_SPEC_URL` in `.env`.
- API tests can opt into runtime response-schema checks with the
  `validateApiResponse` fixture.
- Use `.spec.ts` filenames. Mark only fast, representative checks with
  `@smoke`.
- `npm test` runs the full configured suite.
- `npm run test:smoke` runs tagged API and Chromium tests.
- `npm run check` runs lint, formatting, and TypeScript checks.
- `npm run report` opens the latest HTML report.

The suite produces terminal, HTML, and JUnit reports. Failure screenshots,
videos, and traces are retained for diagnosis. CI publishes JUnit results when
permissions allow and uploads reports and test artifacts for seven days.

## CI

Pull requests to `main`, pushes to `main`, and manual workflow dispatch run
quality checks and the full cross-browser suite. Fork pull requests do not
receive secrets: authenticated tests must be tagged `@authenticated` and are
excluded from fork runs.

## Full guide

See [UNDERSTANDME.md](./UNDERSTANDME.md) for UI and API authentication setup,
environment configuration, cleanup patterns, detailed reporting, CI behavior,
and troubleshooting.
