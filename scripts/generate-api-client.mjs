import 'dotenv/config';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { generateApi } from 'swagger-typescript-api';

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

const outputDirectory = resolve('tests/api/generated');
await mkdir(outputDirectory, { recursive: true });
await generateApi({
  url: specUrl,
  output: outputDirectory,
  httpClientType: 'fetch',
});

console.log(`Generated OpenAPI client in ${outputDirectory}.`);
