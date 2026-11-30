import { getHandler } from '@azure/functions';
import { makeRequest, makeContext } from './helpers';

import '../functions/swaggerUi/index';

describe('swaggerUi endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('SwaggerUi');
  });

  beforeEach(() => {
    ctx = makeContext();
  });

  it('returns 200', async () => {
    const response = await handler(makeRequest(), ctx);
    expect(response.status).toBe(200);
  });

  it('sets Content-Type to text/html', async () => {
    const response = await handler(makeRequest(), ctx);
    expect(response.headers['Content-Type']).toContain('text/html');
  });

  it('sets Cache-Control: no-store', async () => {
    const response = await handler(makeRequest(), ctx);
    expect(response.headers['Cache-Control']).toBe('no-store');
  });

  it('sets a restrictive Content-Security-Policy header', async () => {
    const response = await handler(makeRequest(), ctx);
    const csp: string = response.headers['Content-Security-Policy'];
    expect(csp).toBeDefined();
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("style-src 'self'");
    expect(csp).toContain("connect-src 'self'");
    // Must not allow any external domains
    expect(csp).not.toContain('unpkg.com');
    expect(csp).not.toContain('cdn.');
    expect(csp).not.toContain('*');
  });

  it('body is a valid HTML document', async () => {
    const response = await handler(makeRequest(), ctx);
    expect(response.body).toContain('<!DOCTYPE html>');
    expect(response.body).toContain('<html');
    expect(response.body).toContain('</html>');
  });

  it('body contains a Swagger UI mount point', async () => {
    const response = await handler(makeRequest(), ctx);
    expect(response.body).toContain('id="swagger-ui"');
  });

  it('references the local openapi.json endpoint', async () => {
    const response = await handler(makeRequest(), ctx);
    expect(response.body).toContain('/api/docs/openapi.json');
  });

  it('serves assets from local routes, not CDN', async () => {
    const response = await handler(makeRequest(), ctx);
    expect(response.body).not.toContain('unpkg.com');
    expect(response.body).toContain('/api/docs/swagger-ui.css');
    expect(response.body).toContain('/api/docs/swagger-ui-bundle.js');
    expect(response.body).toContain('/api/docs/swagger-ui-standalone-preset.js');
  });

  it('logs the request', async () => {
    await handler(makeRequest(), ctx);
    expect(ctx.log).toHaveBeenCalledWith('GET /api/docs');
  });
});
