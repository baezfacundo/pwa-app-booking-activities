import { getHandler } from '@azure/functions';
import { makeRequest, makeContext, parseBody } from './helpers';

jest.mock('../shared/settings', () => ({
  settings: {
    CORS_ALLOWED_ORIGINS: ['https://myapp.com'],
    ENVIRONMENT: 'development',
    isDevelopment: () => true,
    API_VERSION: '1.0.0',
  },
}));

import '../functions/handleOptions/index';

describe('handleOptions endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('HandleOptions');
  });

  beforeEach(() => {
    ctx = makeContext();
  });

  // ── Happy path ───────────────────────────────────────────────────────────
  it('should return 200 for CORS preflight request', async () => {
    const req = makeRequest({
      headers: { origin: 'http://localhost:5173' },
      params: { path: 'users/me' },
    });

    const response = await handler(req, ctx);

    expect(response.status).toBe(200);
  });

  it('should include required CORS headers', async () => {
    const req = makeRequest({
      headers: { origin: 'http://localhost:5173' },
      params: {},
    });

    const response = await handler(req, ctx);

    expect(response.headers).toHaveProperty('Access-Control-Allow-Methods');
    expect(response.headers).toHaveProperty('Access-Control-Allow-Headers');
    expect(response.headers).toHaveProperty('Access-Control-Allow-Credentials', 'true');
    expect(response.headers).toHaveProperty('Access-Control-Max-Age');
  });

  it('should return empty body', async () => {
    const req = makeRequest({ headers: { origin: 'http://localhost:5173' } });
    const response = await handler(req, ctx);
    expect(response.body).toBe('');
  });

  it('should handle request with path parameter', async () => {
    const req = makeRequest({
      headers: { origin: 'https://example.com' },
      params: { path: 'api/users/123/profile' },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(200);
  });

  it('should handle request without origin header', async () => {
    const req = makeRequest({ headers: {} });
    const response = await handler(req, ctx);
    expect(response.status).toBe(200);
  });

  it('should log the OPTIONS request path', async () => {
    const req = makeRequest({
      headers: { origin: 'http://localhost:5173' },
      params: { path: 'some/path' },
    });

    await handler(req, ctx);
    expect(ctx.log).toHaveBeenCalled();
  });
});
