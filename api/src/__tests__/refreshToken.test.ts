import { getHandler } from '@azure/functions';
import { makeRequest, makeContext, parseBody } from './helpers';

jest.mock('../shared/cosmosDbService', () => ({
  CosmosDBService: {
    getRefreshTokensContainer: jest.fn(() => ({})),
    getUsersContainer: jest.fn(() => ({})),
    getItem: jest.fn(),
    getItem2: jest.fn(), // helper alias
    replaceItem: jest.fn(),
    createItem: jest.fn(),
  },
}));

jest.mock('../shared/settings', () => ({
  ...jest.requireActual('../shared/settings'),
  settings: {
    JWT_SECRET_KEY: 'dev-secret-key-change-in-production',
    JWT_ALGORITHM: 'HS256',
    JWT_EXPIRATION_MINUTES: 15,
    REFRESH_TOKEN_EXPIRATION_DAYS: 15,
    ENVIRONMENT: 'development',
    isDevelopment: () => true,
  },
}));

import { CosmosDBService } from '../shared/cosmosDbService';
import '../functions/refreshToken/index';

const mockGetItem = CosmosDBService.getItem as jest.Mock;
const mockReplaceItem = CosmosDBService.replaceItem as jest.Mock;
const mockCreateItem = CosmosDBService.createItem as jest.Mock;

const futureDate = new Date(Date.now() + 86400000 * 14).toISOString();

const sampleTokenRecord = {
  id: 'tokenhash',
  userId: 'user-123',
  tokenHash: 'tokenhash',
  isRevoked: false,
  createdAt: '2024-01-01T00:00:00Z',
  expiresAt: futureDate,
};

const sampleUser = {
  id: 'user-123',
  userId: 'user-123',
  email: 'testuser@example.com',
  role: 'member',
  isActive: true,
};

describe('refreshToken endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('RefreshToken');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();

    // By default: first call → token record, second call → user
    let callCount = 0;
    mockGetItem.mockImplementation(async () => {
      callCount++;
      if (callCount === 1) return sampleTokenRecord;
      return sampleUser;
    });

    mockReplaceItem.mockResolvedValue({ ...sampleTokenRecord, isRevoked: true });
    mockCreateItem.mockResolvedValue({});
  });

  // ── Happy path ───────────────────────────────────────────────────────────
  it('should return 200 with new auth cookies on valid refresh token', async () => {
    const req = makeRequest({
      headers: { cookie: 'refresh_token=somevalidtoken' },
    });

    const response = await handler(req, ctx);

    expect(response.status).toBe(200);
    expect(parseBody(response).data.message).toBe('Token refreshed successfully');
    expect(response.cookies).toHaveLength(2);
    expect(response.cookies[0].name).toBe('auth_token');
    expect(response.cookies[1].name).toBe('refresh_token');
  });

  it('should revoke the old token', async () => {
    const req = makeRequest({
      headers: { cookie: 'refresh_token=somevalidtoken' },
    });

    await handler(req, ctx);

    expect(mockReplaceItem).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ isRevoked: true }),
      expect.any(String)
    );
  });

  it('should create a new token record', async () => {
    const req = makeRequest({
      headers: { cookie: 'refresh_token=somevalidtoken' },
    });

    await handler(req, ctx);

    expect(mockCreateItem).toHaveBeenCalled();
  });

  // ── Missing token (401) ──────────────────────────────────────────────────
  it('should return 401 when no refresh token cookie is present', async () => {
    const req = makeRequest({ headers: {} });
    const response = await handler(req, ctx);
    expect(response.status).toBe(401);
    expect(parseBody(response).error).toBe('Se requiere el token de actualización');
  });

  it('should return 401 when cookie header is absent entirely', async () => {
    const req = makeRequest({});
    const response = await handler(req, ctx);
    expect(response.status).toBe(401);
  });

  // ── Invalid token (401) ──────────────────────────────────────────────────
  it('should return 401 when refresh token is not found in database', async () => {
    mockGetItem.mockRejectedValueOnce(new Error('Not found'));

    const req = makeRequest({
      headers: { cookie: 'refresh_token=unknowntoken' },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(401);
    expect(parseBody(response).error).toBe('Token de actualización inválido');
  });

  it('should return 401 when refresh token is revoked', async () => {
    mockGetItem.mockResolvedValueOnce({ ...sampleTokenRecord, isRevoked: true });

    const req = makeRequest({
      headers: { cookie: 'refresh_token=revokedtoken' },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(401);
    expect(parseBody(response).error).toBe('Token de actualización inválido o expirado');
  });

  it('should return 401 when refresh token is expired', async () => {
    const pastDate = new Date(Date.now() - 1000).toISOString();
    mockGetItem.mockResolvedValueOnce({ ...sampleTokenRecord, expiresAt: pastDate });

    const req = makeRequest({
      headers: { cookie: 'refresh_token=expiredtoken' },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(401);
    expect(parseBody(response).error).toBe('Token de actualización inválido o expirado');
  });

  // ── User not found (401) ─────────────────────────────────────────────────
  it('should return 401 when user is not found', async () => {
    mockGetItem
      .mockResolvedValueOnce(sampleTokenRecord) // token record found
      .mockRejectedValueOnce(new Error('Usuario no encontrado')); // user not found

    const req = makeRequest({
      headers: { cookie: 'refresh_token=validtoken' },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(401);
    expect(parseBody(response).error).toBe('Usuario no encontrado');
  });

  // ── Deactivated user (401) ───────────────────────────────────────────────
  it('should return 401 when user account is deactivated', async () => {
    mockGetItem
      .mockResolvedValueOnce(sampleTokenRecord)
      .mockResolvedValueOnce({ ...sampleUser, isActive: false });

    const req = makeRequest({
      headers: { cookie: 'refresh_token=validtoken' },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(401);
    expect(parseBody(response).error).toBe('La cuenta está desactivada');
  });

  // ── Server error (500) ───────────────────────────────────────────────────
  it('should return 500 when replaceItem throws unexpectedly', async () => {
    mockGetItem
      .mockResolvedValueOnce(sampleTokenRecord)
      .mockResolvedValueOnce(sampleUser);
    mockReplaceItem.mockRejectedValueOnce(new Error('Replace failed'));

    const req = makeRequest({
      headers: { cookie: 'refresh_token=validtoken' },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('Error al renovar el token');
  });
});
