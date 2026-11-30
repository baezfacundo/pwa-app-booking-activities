/**
 * Shared test helpers for Azure Functions endpoint testing.
 */

/**
 * Creates a fake HttpRequest-like object that mirrors Azure Functions v4 API.
 */
export function makeRequest(options: {
  headers?: Record<string, string>;
  params?: Record<string, string>;
  query?: Record<string, string>;
  body?: unknown;
} = {}): any {
  return {
    headers: {
      get: (name: string) => options.headers?.[name.toLowerCase()] ?? null,
    },
    params: options.params ?? {},
    query: {
      get: (name: string) => options.query?.[name] ?? null,
    },
    json: async () => options.body ?? {},
  };
}

/**
 * Creates a fake InvocationContext with jest mock functions for logging.
 */
export function makeContext(): any {
  return {
    log: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    info: jest.fn(),
    debug: jest.fn(),
  };
}

/**
 * Parses the JSON body from an HttpResponseInit object.
 */
export function parseBody(response: any): any {
  return JSON.parse(response.body as string);
}

/**
 * Default mock user payload matching JwtPayload interface.
 */
export const mockMemberUser = {
  user_id: 'user-123',
  role: 'member',
};

export const mockAdminUser = {
  user_id: 'admin-456',
  role: 'admin',
};

/**
 * A sample user record as stored in Cosmos DB.
 */
export const sampleUserRecord = {
  id: 'user-123',
  email: 'testuser@example.com',
  passwordHash: '$2a$10$hashedpassword',
  firstName: 'Test',
  lastName: 'User',
  birthDate: '1990-01-01',
  avatarUrl: '',
  weeklyLimit: 3,
  defaultSchedule: [],
  isActive: true,
  role: 'member',
  createdAt: '2024-01-01T00:00:00.000Z',
  updatedAt: '2024-01-01T00:00:00.000Z',
};
