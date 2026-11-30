import { getHandler } from '@azure/functions';
import { makeRequest, makeContext } from './helpers';

jest.mock('../openapi', () => ({
  openapiSpec: {
    openapi: '3.0.3',
    info: { title: 'Magic Performance API', version: '1.0.0', description: 'Test API' },
    paths: { '/users/login': { post: { summary: 'Login' } } },
  },
}));

import '../functions/swaggerDocs/index';

describe('swaggerDocs endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('SwaggerDocs');
  });

  beforeEach(() => {
    ctx = makeContext();
  });

  it('returns 200', async () => {
    const response = await handler(makeRequest(), ctx);
    expect(response.status).toBe(200);
  });

  it('sets Content-Type to application/json', async () => {
    const response = await handler(makeRequest(), ctx);
    expect(response.headers['Content-Type']).toBe('application/json');
  });

  it('sets Cache-Control: no-store', async () => {
    const response = await handler(makeRequest(), ctx);
    expect(response.headers['Cache-Control']).toBe('no-store');
  });

  it('returns a valid JSON body', async () => {
    const response = await handler(makeRequest(), ctx);
    expect(() => JSON.parse(response.body as string)).not.toThrow();
  });

  it('body contains required OpenAPI top-level fields', async () => {
    const response = await handler(makeRequest(), ctx);
    const body = JSON.parse(response.body as string);

    expect(body).toHaveProperty('openapi', '3.0.3');
    expect(body).toHaveProperty('info');
    expect(body).toHaveProperty('paths');
  });

  it('logs the request', async () => {
    await handler(makeRequest(), ctx);
    expect(ctx.log).toHaveBeenCalledWith('GET /api/docs/openapi.json');
  });
});
