import { makeContext, makeRequest } from './helpers';

describe('requireAuth', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('should bypass auth when AUTH_ENABLED is false in development', async () => {
    process.env.ENVIRONMENT = 'development';
    process.env.AUTH_ENABLED = 'false';

    const verifyJwtToken = jest.fn();
    const extractTokenFromCookie = jest.fn();
    const createErrorResponse = jest.fn();

    jest.doMock('../shared/jwtUtils', () => ({
      verifyJwtToken,
      extractTokenFromCookie,
    }));

    jest.doMock('../shared/responses', () => ({
      createErrorResponse,
    }));

    const { requireAuth } = await import('../shared/authMiddleware');
    const request = makeRequest();
    const context = makeContext();
    const handler = jest.fn().mockResolvedValue({ status: 200, body: 'ok' });

    const response = await requireAuth(request, context, handler);

    expect(response).toEqual({ status: 200, body: 'ok' });
    expect(handler).toHaveBeenCalledWith(request, context, {
      user_id: 'local-dev-user',
      role: 'admin',
    });
    expect(context.warn).toHaveBeenCalledWith(
      'Authentication bypass is enabled because AUTH_ENABLED is false in development.'
    );
    expect(extractTokenFromCookie).not.toHaveBeenCalled();
    expect(verifyJwtToken).not.toHaveBeenCalled();
    expect(createErrorResponse).not.toHaveBeenCalled();
  });

  it('should not bypass auth outside development even if AUTH_ENABLED is false', async () => {
    process.env.ENVIRONMENT = 'production';
    process.env.AUTH_ENABLED = 'false';

    const verifyJwtToken = jest.fn();
    const extractTokenFromCookie = jest.fn().mockReturnValue(null);
    const unauthorizedResponse = { status: 401, body: 'unauthorized' };
    const createErrorResponse = jest.fn().mockReturnValue(unauthorizedResponse);

    jest.doMock('../shared/jwtUtils', () => ({
      verifyJwtToken,
      extractTokenFromCookie,
    }));

    jest.doMock('../shared/responses', () => ({
      createErrorResponse,
    }));

    const { requireAuth } = await import('../shared/authMiddleware');
    const request = makeRequest();
    const context = makeContext();
    const handler = jest.fn();

    const response = await requireAuth(request, context, handler);

    expect(response).toBe(unauthorizedResponse);
    expect(handler).not.toHaveBeenCalled();
    expect(extractTokenFromCookie).toHaveBeenCalledWith(null);
    expect(verifyJwtToken).not.toHaveBeenCalled();
    expect(createErrorResponse).toHaveBeenCalledWith(
      'Autenticación requerida',
      401,
      'Credenciales de autenticación ausentes o inválidas',
      null
    );
  });
});