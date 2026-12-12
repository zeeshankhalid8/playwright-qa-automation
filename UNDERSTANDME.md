# Understand this project

## 1. What this project is

This is a starter framework for checking a web application automatically.
Think of Playwright as a robot tester: UI tests tell it what to click and
verify in a browser, while API tests tell it what HTTP requests to send and
what responses to expect.

The framework provides test organization, environment configuration,
authentication helpers, cleanup support, CI workflows, and reports. It does not
yet contain complete tests for a particular business application. The sample UI
tests target the Playwright documentation website; replace them with tests for
your own application.

## 2. UI automation

UI tests are TypeScript files under `tests/ui/` whose names end in `.spec.ts`.
They run in Chromium, Firefox, and WebKit. The current examples check the
Playwright documentation page title and follow its “Get started” link.

Tests use Playwright's browser fixtures, accessible locators such as
`getByRole`, and retrying assertions such as `toBeVisible()`. Add a test for a
real workflow, for example signing in, searching, or submitting a form, and
assert what a user should see.

### Optional UI sign-in

UI sign-in is off by default. To enable it, set `UI_AUTH_ENABLED=true` and
configure the application's login path, accessible username/password labels,
sign-in button, and successful post-login URL. The `auth-setup` project signs
in once and saves browser storage state to `playwright/.auth/user.json`; UI
browser projects then reuse it. The saved state contains cookies and
localStorage, but not sessionStorage.

The default login assumptions are `/login`, labels `Username` and `Password`,
button `Sign in`, and a post-login URL matching `**/dashboard`. Change them to
match the application. This setup does not automatically handle MFA, SSO,
CAPTCHA, or other custom sign-in flows.

## 3. API automation

API tests are TypeScript `.spec.ts` files under `tests/api/`. They run once in
the `api` project, not once per browser. The current basic smoke test sends
`GET /` to the configured API base URL and checks for a successful response.
Replace it with tests for the application's real endpoints and response
contracts.

Use Playwright's built-in `request` fixture for endpoints that do not require
authentication. For protected endpoints, import `test` and `expect` from
`tests/fixtures/api.fixture.ts` and use its `authenticatedRequest` fixture.
That fixture obtains a bearer token before making requests.

### Generate a client and validate responses with OpenAPI

The project can generate a Fetch-based TypeScript API client and validate API
response bodies against schemas from an OpenAPI 2.0 or 3.0 JSON/YAML document.
Set `OPENAPI_SPEC_URL` in the ignored `.env` file to the document URL. The
example value in `.env.example` is only a placeholder and must be replaced:

```dotenv
OPENAPI_SPEC_URL=https://api.example.test/openapi.json
```

Generate the client on demand:

```sh
npm run api:generate
```

The generated file is written to `tests/api/generated/Api.ts`. The generator
checks the document version and rejects OpenAPI 3.1 because the selected client
generator does not support it. Runtime response validation also rejects
unsupported versions rather than silently accepting a mismatched schema.
Generation is not part of `npm test` or `npm run check`; those commands do not
need access to the OpenAPI document. Commit the generated file with the tests
that use it, and regenerate it when the API schema changes. Treat the generated
file as read-only. The schema URL must be accessible to the generator;
authenticated schema downloads are not configured by this starter.

Authenticated generated-client tests can use the `apiBaseUrl` and `apiToken`
fixtures, which share the same environment selection and per-spec-file token
cache as `authenticatedRequest`:

```ts
import { Api } from './generated/Api';
import { expect, test } from '../fixtures/api.fixture';

test('lists pets from the API', async ({
  apiBaseUrl,
  apiToken,
  validateApiResponse,
}) => {
  const api = new Api({
    baseUrl: apiBaseUrl,
    baseApiParams: {
      headers: { Authorization: `Bearer ${apiToken}` },
    },
  });

  const response = await api.pets.listPets();
  await validateApiResponse('listPets', {
    status: response.status,
    body: response.data,
    contentType: response.headers.get('content-type') ?? undefined,
  });
  expect(response.data).toBeDefined();
});
```

The `pets.listPets` operation in this example is generated from a schema with
the matching tag and `operationId`; generated operation names depend on the
document. `validateApiResponse` requires an operation's `operationId`, HTTP
status, and response body. Provide the response content type when the schema
does not identify a single media type or `application/json`. It validates
response schemas at runtime, including component references; compile-time
TypeScript types alone do not validate live responses. Runtime validation
requires OpenAPI `$ref` values to be local to the document; bundle external
references before using the validator. Public API operations can use the
built-in `request` fixture without an API token.

### API sign-in and token handling

The API login helper uses `UI_USERNAME` and `UI_PASSWORD` to send a JSON login
request. If both `API_USERNAME` and `API_PASSWORD` are set, those API-specific
credentials are used instead. Provide both API values or neither. Defaults are:

- Endpoint: `API_AUTH_PATH=/auth/login`
- Username field: `API_AUTH_USERNAME_FIELD=username`
- Password field: `API_AUTH_PASSWORD_FIELD=password`
- Token response field: `API_AUTH_TOKEN_RESPONSE_PATH=access_token`

The token response field supports dot notation, such as `data.accessToken`.
Configure these values if the API uses different names or a different login
path. The API must return the bearer token in a JSON response; other protocols
or more involved login flows require adapting the helper.

The bearer token is cached in memory per API spec file. It is not written to a
file. API token exchange works independently of `UI_AUTH_ENABLED`; that switch
controls browser sign-in only.

Tag tests that require authentication with `@authenticated`. The full suite
runs on pull requests, but fork pull requests do not receive secrets, so their
run disables browser sign-in and excludes tests with that tag. Use both
`@smoke` and `@authenticated` when an authenticated test should also be
included in the locally invoked smoke suite.

### Test-data cleanup

Authenticated API tests can use `registerApiCleanup` from
`tests/fixtures/api.fixture.ts` to register cleanup callbacks. They run in
reverse registration order, including when the test body fails. Cleanup errors
are reported as test failures. Register cleanup immediately after obtaining a
created resource's ID, before making further assertions.

## 4. Reports and artifacts

The project includes three Playwright reporters:

1. **List reporter:** prints test progress and results in the terminal.

2. **HTML reporter:** writes a browsable report to `playwright-report/`. Open
   the latest report with `npm run report`.

3. **JUnit reporter:** writes XML to `test-results/results.xml`. CI publishes
   these results in GitHub's checks/test-results UI when permissions allow.

On failure, Playwright retains screenshots, video, and traces. These help show
what happened during a failed test. In GitHub Actions, the HTML report and
test-results/failure evidence are uploaded as artifacts and retained for 7
days.

### What is reported

Reports include test names, the project/browser that ran each test, pass/fail
status, and failure details such as assertion errors. Failure artifacts can
include screenshots, recorded video, page content, and request details. They
may contain sensitive application data; use test accounts and synthetic data,
avoid printing credentials, and check who can access workflow artifacts before
sharing them.

Lint, formatting, and TypeScript checks are quality gates, not Playwright test
reports.

## 5. Start UI automation for a web application

1. Use a safe, dedicated test environment and test account. Do not run
   destructive tests against production or use real customer data.

2. Copy `.env.example` to `.env`. The `.env` file is ignored by Git. Set the
   UI URL and, if sign-in is needed, the login configuration and credentials:

   ```dotenv
   TARGET_ENV=qa
   BASE_URL_QA=https://qa.example.test

   UI_AUTH_ENABLED=true
   UI_LOGIN_PATH=/login
   UI_USERNAME_LABEL=Username
   UI_PASSWORD_LABEL=Password
   UI_LOGIN_BUTTON=Sign in
   UI_AUTH_SUCCESS_URL=**/dashboard
   UI_USERNAME=your-test-user
   UI_PASSWORD=your-test-password
   ```

   These example values are illustrative; replace the URL, field labels,
   button, and success URL with the application's actual values. Credentials
   in `.env.example` are fake placeholders.

3. Install dependencies and supported browsers:

   ```sh
   npm run setup
   ```

   The project expects Node.js 22 or later. On Linux, if browser system
   dependencies are missing, run `npx playwright install --with-deps`.

4. Add UI tests under `tests/ui/`, using the application's actual screens,
   locators, and expected behavior.

5. Run the tests:

   ```sh
   npm run test:chromium
   ```

   Use `npm run test:firefox` or `npm run test:webkit` for a specific browser.
   `npm test` runs the full configured suite, including API tests and UI tests
   in all three browsers.

The `BASE_URL` environment variable overrides the URL selected by
`TARGET_ENV`. For a one-off run:

```sh
BASE_URL=https://preview.example.test npm run test:chromium
```

Supported `TARGET_ENV` names are `development`, `qa`, `staging`, and
`production`. Configure the matching `BASE_URL_<ENVIRONMENT>` value. Development
defaults to `https://playwright.dev`; other environments need their URL
configured. A missing selected URL produces an explicit configuration error.

## 6. Start API automation for an API

1. Configure the API URL. Set `API_BASE_URL` if the API is on a different host
   from the UI; otherwise the API project uses the selected UI `baseURL`. For
   production, `API_BASE_URL_PRODUCTION` is used when `API_BASE_URL` is unset.

2. If the API requires login, provide `UI_USERNAME` and `UI_PASSWORD` in the
   ignored local `.env` file and configure `API_AUTH_PATH`,
   `API_AUTH_USERNAME_FIELD`, `API_AUTH_PASSWORD_FIELD`, and
   `API_AUTH_TOKEN_RESPONSE_PATH` to match its JSON login contract.
   Alternatively, provide both `API_USERNAME` and `API_PASSWORD` to use
   API-specific credentials.

3. Add API specs under `tests/api/`. Use Playwright's built-in `request`
   fixture for public endpoints or `authenticatedRequest` from the project
   fixture for bearer-authenticated endpoints.

4. Run only the API project:

   ```sh
   npx playwright test --project=api
   ```

If the API's URL varies by environment, set `TARGET_ENV` and
`BASE_URL_<ENVIRONMENT>` for the UI environment and set `API_BASE_URL` for the
API host. For a one-off API run, set `API_BASE_URL` on the command:

```sh
API_BASE_URL=https://api.qa.example.test npx playwright test --project=api
```

If API authentication uses a different username/password from UI login, or
requires extra fields, form encoding, headers, CSRF, or a non-JSON token
response, the current helper is not sufficient as-is and must be customized.

## 7. Environments, secrets, and CI

Locally, copy `.env.example` to `.env`; `.gitignore` excludes `.env` and saved
browser auth state from Git. Never put real credentials in `.env.example` or
commit them. In GitHub Actions, store `UI_USERNAME` and `UI_PASSWORD` as
repository secrets. If the API uses different credentials, store both
`API_USERNAME` and `API_PASSWORD` as repository secrets. Store non-secret URLs
and login options as repository variables.

The workflow in `.github/workflows/playwright.yml`:

- Runs Biome lint, formatting, and TypeScript checks.
- Runs the full cross-browser suite on pull requests to `main`, pushes to
  `main`, and manual workflow dispatch.
- Publishes JUnit results when permissions allow and uploads reports/failure
  evidence for 7 days.
- Pins GitHub Actions to immutable commit SHAs.

Forked pull requests do not receive repository secrets. Their full-suite run
turns off UI authentication and excludes tests tagged `@authenticated`;
quality checks and public tests still run. Tag an authenticated test with
`@authenticated` so it runs only where secrets are available.

Tests targeting `TARGET_ENV=production` are blocked unless
`ALLOW_PRODUCTION_TESTS=true`. The guard also compares selected URL origins to
the configured `BASE_URL_PRODUCTION` and `API_BASE_URL_PRODUCTION` values.
Production runs are intended only for explicitly approved, non-destructive
checks. In GitHub Actions, production opt-in is accepted only for manual
workflow dispatch via the `ALLOW_PRODUCTION_TESTS` secret; pull requests and
pushes cannot enable it. For an approved local run, set the flag explicitly:

```sh
ALLOW_PRODUCTION_TESTS=true TARGET_ENV=production npm test
```

CI retries failed tests twice and fails the run if a test only passes on retry.
The default CI worker count is two. Set the optional `CI_WORKERS` repository
variable to a positive whole number to adjust concurrency. Increase it only
when tests are independent and the runner has enough resources.

## 8. Commands and other useful details

```sh
npm run setup          # Install dependencies and Playwright browsers
npm run setup:test     # Set up dependencies/browsers, then run the full suite
npm test               # Run the complete suite
npm run test:smoke     # Run tagged API and Chromium smoke tests
npm run test:headed    # Run with visible browser windows
npm run test:debug     # Open Playwright Inspector
npm run test:ui        # Open Playwright's interactive test UI
npm run api:generate   # Generate API client/types from OPENAPI_SPEC_URL
npm run report         # Open the latest HTML report
npm run check          # Lint, formatting check, and TypeScript check
```

`npm run setup:test` installs dependencies and browsers, then runs the full
suite.

Create files as `<feature>.spec.ts`. Add `{ tag: '@smoke' }` only to a small
number of fast, representative checks for `npm run test:smoke`. The full suite
includes both tagged and untagged tests.

This starter deliberately has no page-object layer yet. Add page objects or
additional shared fixtures when they reduce repeated code in real application
tests; they are not required for the current small examples.
