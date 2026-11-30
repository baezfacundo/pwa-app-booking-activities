import { getHandler } from '@azure/functions';
import { makeRequest, makeContext } from './helpers';
import * as fs from 'fs';

jest.mock('fs', () => ({
  readFileSync: jest.fn(),
}));

const mockReadFileSync = fs.readFileSync as jest.Mock;

import '../functions/swaggerUiAssets/index';

describe('swaggerUiAssets endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('SwaggerUiAsset');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    mockReadFileSync.mockReturnValue('/* mock content */');
  });

  it('returns 200 for swagger-ui.css', async () => {
    const req = makeRequest({ params: { asset: 'swagger-ui.css' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(200);
  });

  it('sets text/css Content-Type for .css asset', async () => {
    const req = makeRequest({ params: { asset: 'swagger-ui.css' } });
    const response = await handler(req, ctx);
    expect(response.headers['Content-Type']).toBe('text/css; charset=utf-8');
  });

  it('returns 200 for swagger-ui-bundle.js', async () => {
    const req = makeRequest({ params: { asset: 'swagger-ui-bundle.js' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(200);
  });

  it('sets application/javascript Content-Type for .js asset', async () => {
    const req = makeRequest({ params: { asset: 'swagger-ui-bundle.js' } });
    const response = await handler(req, ctx);
    expect(response.headers['Content-Type']).toBe('application/javascript; charset=utf-8');
  });

  it('returns 200 for swagger-ui-standalone-preset.js', async () => {
    const req = makeRequest({ params: { asset: 'swagger-ui-standalone-preset.js' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(200);
  });

  it('returns 404 for an unknown asset', async () => {
    const req = makeRequest({ params: { asset: 'unknown.xyz' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(404);
  });

  it('returns 404 when no asset param is provided', async () => {
    const req = makeRequest({ params: {} });
    const response = await handler(req, ctx);
    expect(response.status).toBe(404);
  });

  it('returns 404 and does not expose the error when readFileSync throws', async () => {
    mockReadFileSync.mockImplementationOnce(() => {
      throw new Error('File not found');
    });
    const req = makeRequest({ params: { asset: 'swagger-ui.css' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(404);
    expect(response.body).toBe('Not found');
  });

  it('logs the error when readFileSync throws', async () => {
    mockReadFileSync.mockImplementationOnce(() => {
      throw new Error('IO error');
    });
    const req = makeRequest({ params: { asset: 'swagger-ui.css' } });
    await handler(req, ctx);
    expect(ctx.error).toHaveBeenCalled();
  });

  it('sets Cache-Control for allowed assets', async () => {
    const req = makeRequest({ params: { asset: 'swagger-ui.css' } });
    const response = await handler(req, ctx);
    expect(response.headers['Cache-Control']).toBe('public, max-age=3600');
  });
});
