import { createServer } from 'node:http';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { assertApiResponseMatchesOpenApi } from '../fixtures/api-contract';

async function withOpenApiDocument(
  document: unknown,
  run: (specUrl: string) => Promise<void>,
): Promise<void> {
  const server = createServer((_request, response) => {
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify(document));
  });

  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    throw new Error('Could not determine the local OpenAPI server address.');
  }

  try {
    await run(
      `http://127.0.0.1:${address.port}/openapi.json?case=${randomUUID()}`,
    );
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

function createOpenApiDocument(version: string): Record<string, unknown> {
  return {
    openapi: version,
    info: { title: 'Contract test API', version: '1.0.0' },
    paths: {
      '/pets/{petId}': {
        get: {
          operationId: 'getPet',
          responses: {
            '200': {
              $ref: '#/components/responses/PetFound',
            },
          },
        },
      },
    },
    components: {
      responses: {
        PetFound: {
          description: 'Pet found',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/Pet' },
            },
          },
        },
      },
      schemas: {
        Pet: {
          type: 'object',
          required: ['id'],
          properties: {
            id: { type: 'integer' },
            name: { type: 'string', nullable: true },
          },
        },
      },
    },
  };
}

test('validates a response against its OpenAPI operation schema', async () => {
  await withOpenApiDocument(createOpenApiDocument('3.0.0'), async (specUrl) => {
    await expect(
      assertApiResponseMatchesOpenApi(
        'getPet',
        {
          status: 200,
          contentType: 'application/json; charset=utf-8',
          body: { id: 7, name: null },
        },
        specUrl,
      ),
    ).resolves.toBeUndefined();

    await expect(
      assertApiResponseMatchesOpenApi(
        'getPet',
        {
          status: 200,
          contentType: 'application/json',
          body: { id: 'not-an-integer' },
        },
        specUrl,
      ),
    ).rejects.toThrow(
      'OpenAPI response validation failed for "getPet" (HTTP 200):',
    );
  });
});

test('rejects OpenAPI 3.1 instead of silently validating an unsupported schema dialect', async () => {
  await withOpenApiDocument(createOpenApiDocument('3.1.0'), async (specUrl) => {
    await expect(
      assertApiResponseMatchesOpenApi(
        'getPet',
        { status: 200, body: { id: 7 }, contentType: 'application/json' },
        specUrl,
      ),
    ).rejects.toThrow(
      'Runtime API contract validation supports OpenAPI 2.0 and 3.0; found "3.1.0".',
    );
  });
});
