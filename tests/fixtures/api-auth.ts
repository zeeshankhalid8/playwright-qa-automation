import { request } from '@playwright/test';

export type ApiAuthConfig = {
  path: string;
  usernameField: string;
  passwordField: string;
  tokenResponsePath: string;
  username: string;
  password: string;
};

export function createFileScopedTokenProvider(
  acquireToken: (baseURL: string) => Promise<string>,
) {
  const tokensByFile = new Map<string, Promise<string>>();

  return (file: string, baseURL: string): Promise<string> => {
    const cachedToken = tokensByFile.get(file);
    if (cachedToken) {
      return cachedToken;
    }

    const token = acquireToken(baseURL).catch((error: unknown) => {
      tokensByFile.delete(file);
      throw error;
    });
    tokensByFile.set(file, token);
    return token;
  };
}

function getApiAuthConfig(): ApiAuthConfig {
  const username = process.env.UI_USERNAME;
  const password = process.env.UI_PASSWORD;
  if (!username || !password) {
    throw new Error(
      'Authenticated API tests require UI_USERNAME and UI_PASSWORD.',
    );
  }

  return {
    path: process.env.API_AUTH_PATH || '/auth/login',
    usernameField: process.env.API_AUTH_USERNAME_FIELD || 'username',
    passwordField: process.env.API_AUTH_PASSWORD_FIELD || 'password',
    tokenResponsePath:
      process.env.API_AUTH_TOKEN_RESPONSE_PATH || 'access_token',
    username,
    password,
  };
}

function valueAtPath(value: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((current, key) => {
    if (typeof current !== 'object' || current === null || !(key in current)) {
      return undefined;
    }
    return (current as Record<string, unknown>)[key];
  }, value);
}

export async function requestApiToken(
  baseURL: string,
  config: ApiAuthConfig,
): Promise<string> {
  const apiContext = await request.newContext({ baseURL });
  try {
    const response = await apiContext.post(config.path, {
      data: {
        [config.usernameField]: config.username,
        [config.passwordField]: config.password,
      },
    });
    if (!response.ok()) {
      throw new Error(
        `API authentication failed with HTTP ${response.status()}.`,
      );
    }

    const body: unknown = await response.json();
    const token = valueAtPath(body, config.tokenResponsePath);
    if (typeof token !== 'string' || token.trim().length === 0) {
      throw new Error(
        `API authentication response did not contain a token at "${config.tokenResponsePath}".`,
      );
    }
    return token.trim();
  } finally {
    await apiContext.dispose();
  }
}

export const getFileScopedApiToken = createFileScopedTokenProvider((baseURL) =>
  requestApiToken(baseURL, getApiAuthConfig()),
);
