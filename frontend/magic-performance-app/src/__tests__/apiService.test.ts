import { beforeEach, describe, expect, it, vi } from 'vitest';

type ResponseErrorHandler = (error: unknown) => Promise<unknown>;

let responseErrorHandler: ResponseErrorHandler;

const logoutMock = vi.fn();
const apiClientMock = {
  interceptors: {
    request: {
      use: vi.fn(),
    },
    response: {
      use: vi.fn((_, onRejected: ResponseErrorHandler) => {
        responseErrorHandler = onRejected;
      }),
    },
  },
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
};

vi.mock('axios', () => {
  const create = vi.fn(() => apiClientMock);

  return {
    default: { create },
    create,
    AxiosError: class AxiosError extends Error {},
  };
});

vi.mock('../helpers/envHelpers', () => ({
  getEnvVar: vi.fn(() => '/api'),
}));

vi.mock('../services/authService', () => ({
  authService: {
    logout: logoutMock,
  },
}));

describe('apiService auth error handling', () => {
  beforeEach(async () => {
    vi.resetModules();
    vi.clearAllMocks();
    responseErrorHandler = vi.fn() as unknown as ResponseErrorHandler;

    apiClientMock.interceptors.response.use.mockImplementation((_, onRejected: ResponseErrorHandler) => {
      responseErrorHandler = onRejected;
    });

    await import('../services/apiService');
  });

  it('does not logout or redirect for 401 errors from the login endpoint', async () => {
    const loginError = {
      response: {
        status: 401,
        data: {
          error: 'Invalid credentials',
        },
      },
      config: {
        url: '/users/login',
      },
    };

    await expect(responseErrorHandler(loginError)).rejects.toBe(loginError);
    expect(logoutMock).not.toHaveBeenCalled();
  });
});