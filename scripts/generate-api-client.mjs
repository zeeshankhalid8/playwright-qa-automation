import 'dotenv/config';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { generateApi } from 'swagger-typescript-api';
import { parse } from 'yaml';

const placeholderUrl = 'https://api.example.test/openapi.json';
const specUrl = process.env.OPENAPI_SPEC_URL?.trim();

if (!specUrl || specUrl === placeholderUrl) {
  throw new Error(
    `Set OPENAPI_SPEC_URL in .env to a real OpenAPI document URL before generating the client. Replace the placeholder ${placeholderUrl}.`,
  );
}

let parsedSpecUrl;
try {
  parsedSpecUrl = new URL(specUrl);
} catch {
  throw new Error('OPENAPI_SPEC_URL must be a valid HTTP or HTTPS URL.');
}

if (parsedSpecUrl.protocol !== 'http:' && parsedSpecUrl.protocol !== 'https:') {
  throw new Error('OPENAPI_SPEC_URL must use HTTP or HTTPS.');
}

const schemaResponse = await fetch(specUrl);
if (!schemaResponse.ok) {
  throw new Error(
    `Could not load the OpenAPI document (HTTP ${schemaResponse.status}).`,
  );
}

let document;
try {
  document = parse(await schemaResponse.text());
} catch (error) {
  throw new Error('OPENAPI_SPEC_URL did not return valid JSON or YAML.', {
    cause: error,
  });
}

if (
  typeof document !== 'object' ||
  document === null ||
  Array.isArray(document)
) {
  throw new Error('The OpenAPI document must contain a JSON or YAML object.');
}

const isOpenApi2 = document.swagger === '2.0';
const isOpenApi30 =
  typeof document.openapi === 'string' && /^3\.0\.\d+$/.test(document.openapi);
if (!isOpenApi2 && !isOpenApi30) {
  const version =
    typeof document.openapi === 'string'
      ? document.openapi
      : typeof document.swagger === 'string'
        ? document.swagger
        : 'unknown';
  throw new Error(
    `swagger-typescript-api supports OpenAPI 2.0 and 3.0; found "${version}". OpenAPI 3.1 is not supported by this generator.`,
  );
}

const outputDirectory = resolve('tests/api/generated');
await mkdir(outputDirectory, { recursive: true });
await generateApi({
  url: specUrl,
  output: outputDirectory,
  httpClientType: 'fetch',
});

console.log(`Generated OpenAPI client in ${outputDirectory}.`);
