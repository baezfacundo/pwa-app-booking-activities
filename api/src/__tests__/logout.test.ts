import { getHandler } from '@azure/functions';
import { makeRequest, makeContext, parseBody } from './helpers';

jest.mock('../shared/cosmosDbService', () => ({
  CosmosDBService: {
    getRefreshTokensContainer: jest.fn(() => ({})),
    getItem: jest.fn(),
    replaceItem: jest.fn(),
  },
}));

jest.mock('../shared/settings', () => ({
  settings: {
    ENVIRONMENT: 'development',
    isDevelopment: () => true,
  },
}));

import { CosmosDBService } from '../shared/cosmosDbService';
import '../functions/logout/index';

const mockGetItem = CosmosDBService.getItem as jest.Mock;
const mockReplaceItem = CosmosDBService.replaceItem as jest.Mock;

const sampleTokenRecord = {
  id: 'tokenhash',
  userId: 'user-123',
  tokenHash: 'tokenhash',
  isRevoked: false,
  createdAt: '2024-01-01T00:00:00Z',
  expiresAt: new Date(Date.now() + 86400000).toISOString(),
};

describe('logout endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('Logout');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    mockGetItem.mockResolvedValue(sampleTokenRecord);
    mockReplaceItem.mockResolvedValue({ ...sampleTokenRecord, isRevoked: true });
  });

  // ── Happy path with refresh token ────────────────────────────────────────
  it('should revoke the refresh token and return 200 with clear cookies', async () => {
    const req = makeRequest({
      headers: { cookie: 'refresh_token=somevalidtoken; auth_token=someauthtoken' },
    });

    const response = await handler(req, ctx);

    expect(response.status).toBe(200);
    const body = parseBody(response);
    expect(body.data.message).toBe('Logged out successfully');

    // Should clear both cookies
    expect(response.cookies).toHaveLength(2);
    expect(response.cookies[0].name).toBe('auth_token');
    expect(response.cookies[0].maxAge).toBe(0);
    expect(response.cookies[1].name).toBe('refresh_token');
    expect(response.cookies[1].maxAge).toBe(0);
  });

  it('should call replaceItem with isRevoked: true', async () => {
    const req = makeRequest({
      headers: { cookie: 'refresh_token=mytoken' },
    });

    await handler(req, ctx);

    expect(mockReplaceItem).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ isRevoked: true }),
      expect.any(String)
    );
  });

  // ── Happy path without refresh token ────────────────────────────────────
  it('should return 200 even when no refresh token cookie is present', async () => {
    const req = makeRequest({ headers: {} });

    const response = await handler(req, ctx);

    expect(response.status).toBe(200);
    expect(mockGetItem).not.toHaveBeenCalled();
    expect(mockReplaceItem).not.toHaveBeenCalled();
  });

  it('should return 200 when refresh token not found in DB (graceful failure)', async () => {
    mockGetItem.mockRejectedValueOnce(new Error('Not found'));

    const req = makeRequest({
      headers: { cookie: 'refresh_token=unknowntoken' },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(200);
    const body = parseBody(response);
    expect(body.data.message).toBe('Logged out successfully');
  });

  // ── Server error (500) ───────────────────────────────────────────────────
  it('should return 500 when replaceItem throws an unexpected error', async () => {
    // Make getItem succeed but replaceItem fail with non-recoverable error
    mockGetItem.mockResolvedValue(sampleTokenRecord);
    // We need to make the outer try/catch fail. Simulate by making getRefreshTokensContainer throw
    const { CosmosDBService: CDB } = require('../shared/cosmosDbService');
    (CDB.getRefreshTokensContainer as jest.Mock).mockImplementationOnce(() => {
      throw new Error('Container unavailable');
    });

    const req = makeRequest({
      headers: { cookie: 'refresh_token=sometoken' },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('Error al cerrar sesión');
  });
});
