import OpenAPIResponseValidator, {
  type OpenAPIResponseValidatorArgs,
} from 'openapi-response-validator';
import { parse } from 'yaml';

export type ApiContractResponse = {
  status: number;
  body: unknown;
  contentType?: string;
};

type OpenApiDocument = Record<string, unknown>;

const placeholderUrl = 'https://api.example.test/openapi.json';
const documents = new Map<string, Promise<OpenApiDocument>>();
const httpMethods = new Set([
  'delete',
  'get',
  'head',
  'options',
  'patch',
  'post',
  'put',
  'trace',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function assertSupportedVersion(document: OpenApiDocument): void {
  const openapiVersion = document.openapi;
  if (
    document.swagger === '2.0' ||
    (typeof openapiVersion === 'string' && /^3\.0\.\d+$/.test(openapiVersion))
  ) {
    return;
  }

  const version =
    typeof openapiVersion === 'string'
      ? openapiVersion
      : typeof document.swagger === 'string'
        ? document.swagger
        : 'unknown';
  throw new Error(
    `Runtime API contract validation supports OpenAPI 2.0 and 3.0; found "${version}".`,
  );
}

async function fetchOpenApiDocument(url: string): Promise<OpenApiDocument> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(
      `Could not load the OpenAPI document (HTTP ${response.status}).`,
    );
  }

  const parsed: unknown = parse(await response.text());
  if (!isRecord(parsed)) {
    throw new Error('The OpenAPI document must contain a JSON or YAML object.');
  }
  assertSupportedVersion(parsed);
  return parsed;
}

function getOpenApiDocument(url: string): Promise<OpenApiDocument> {
  const cachedDocument = documents.get(url);
  if (cachedDocument) {
    return cachedDocument;
  }

  const document = fetchOpenApiDocument(url).catch((error: unknown) => {
    documents.delete(url);
    throw error;
  });
  documents.set(url, document);
  return document;
}

function resolveLocalReference(
  document: OpenApiDocument,
  reference: string,
): unknown {
  if (reference === '#') {
    return document;
  }
  if (!reference.startsWith('#/')) {
    throw new Error(
      'Runtime API contract validation currently requires local OpenAPI references.',
    );
  }

  return reference
    .slice(2)
    .split('/')
    .map((part) => part.replaceAll('~1', '/').replaceAll('~0', '~'))
    .reduce<unknown>((current, part) => {
      if (!isRecord(current) || !(part in current)) {
        throw new Error(
          `OpenAPI reference "${reference}" could not be resolved.`,
        );
      }
      return current[part];
    }, document);
}

function resolveResponse(
  document: OpenApiDocument,
  response: unknown,
): Record<string, unknown> {
  let current = response;
  const references = new Set<string>();

  while (isRecord(current) && typeof current.$ref === 'string') {
    if (references.has(current.$ref)) {
      throw new Error('A circular OpenAPI response reference was found.');
    }
    references.add(current.$ref);
    current = resolveLocalReference(document, current.$ref);
  }

  if (!isRecord(current)) {
    throw new Error('The OpenAPI response definition is invalid.');
  }
  return current;
}

function getOperationResponses(
  document: OpenApiDocument,
  operationId: string,
): Record<string, unknown> {
  if (!isRecord(document.paths)) {
    throw new Error('The OpenAPI document does not define any paths.');
  }

  const matches: Record<string, unknown>[] = [];
  for (const pathItem of Object.values(document.paths)) {
    if (!isRecord(pathItem)) {
      continue;
    }
    for (const [method, operation] of Object.entries(pathItem)) {
      if (
        httpMethods.has(method.toLowerCase()) &&
        isRecord(operation) &&
        operation.operationId === operationId &&
        isRecord(operation.responses)
      ) {
        matches.push(operation.responses);
      }
    }
  }

  if (matches.length !== 1) {
    throw new Error(
      matches.length === 0
        ? `OpenAPI operationId "${operationId}" was not found.`
        : `OpenAPI operationId "${operationId}" is not unique.`,
    );
  }
  return matches[0];
}

function getResponseKey(
  responses: Record<string, unknown>,
  status: number,
): string {
  const exactStatus = String(status);
  if (exactStatus in responses) {
    return exactStatus;
  }

  const statusRange = `${Math.floor(status / 100)}XX`;
  if (statusRange in responses) {
    return statusRange;
  }
  if ('default' in responses) {
    return 'default';
  }

  throw new Error(`The OpenAPI operation does not define HTTP ${status}.`);
}

function getResponseSchema(
  response: Record<string, unknown>,
  contentType: string | undefined,
): Record<string, unknown> {
  if (isRecord(response.schema)) {
    return response.schema;
  }

  if (!isRecord(response.content)) {
    return { type: 'null' };
  }

  const mediaTypes = Object.keys(response.content);
  const normalizedContentType = contentType
    ?.split(';', 1)[0]
    .trim()
    .toLowerCase();
  let selectedMediaType: string | undefined;

  if (normalizedContentType) {
    selectedMediaType = mediaTypes.find(
      (mediaType) => mediaType.toLowerCase() === normalizedContentType,
    );
    if (!selectedMediaType && normalizedContentType.endsWith('+json')) {
      selectedMediaType = mediaTypes.find((mediaType) =>
        mediaType.toLowerCase().endsWith('*+json'),
      );
    }
    if (!selectedMediaType) {
      throw new Error(
        `The OpenAPI response does not document content type "${normalizedContentType}".`,
      );
    }
  } else if (mediaTypes.length === 1) {
    [selectedMediaType] = mediaTypes;
  } else if (
    mediaTypes.some(
      (mediaType) => mediaType.toLowerCase() === 'application/json',
    )
  ) {
    selectedMediaType = mediaTypes.find(
      (mediaType) => mediaType.toLowerCase() === 'application/json',
    );
  } else {
    throw new Error(
      'A response content type is required to select the OpenAPI response schema.',
    );
  }

  if (!selectedMediaType) {
    throw new Error('The OpenAPI response does not define a content type.');
  }
  const mediaTypeDefinition = response.content[selectedMediaType];
  if (isRecord(mediaTypeDefinition) && isRecord(mediaTypeDefinition.schema)) {
    return mediaTypeDefinition.schema;
  }
  return { type: 'null' };
}

export async function assertApiResponseMatchesOpenApi(
  operationId: string,
  response: ApiContractResponse,
  specUrl = process.env.OPENAPI_SPEC_URL,
): Promise<void> {
  const url = specUrl?.trim();
  if (!url || url === placeholderUrl) {
    throw new Error(
      'Set OPENAPI_SPEC_URL to a real OpenAPI 2.0 or 3.0 document to validate API responses.',
    );
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error('OPENAPI_SPEC_URL must be a valid HTTP or HTTPS URL.');
  }
  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    throw new Error('OPENAPI_SPEC_URL must use HTTP or HTTPS.');
  }

  const document = await getOpenApiDocument(url);
  const responses = getOperationResponses(document, operationId);
  const responseKey = getResponseKey(responses, response.status);
  const responseDefinition = resolveResponse(document, responses[responseKey]);
  const schema = getResponseSchema(
    responseDefinition,
    response.contentType,
  ) as OpenAPIResponseValidatorArgs['responses'][string]['schema'];

  const validator = new OpenAPIResponseValidator({
    responses: {
      [responseKey]: { schema },
    },
    ...(isRecord(document.definitions)
      ? {
          definitions:
            document.definitions as OpenAPIResponseValidatorArgs['definitions'],
        }
      : {}),
    ...(isRecord(document.components)
      ? {
          components:
            document.components as OpenAPIResponseValidatorArgs['components'],
        }
      : {}),
  });
  const validationError = validator.validateResponse(
    String(response.status),
    response.body,
  );

  if (validationError) {
    throw new Error(
      `OpenAPI response validation failed for "${operationId}" (HTTP ${response.status}): ${JSON.stringify(validationError.errors ?? [])}`,
    );
  }
}
