import { getHandler } from '@azure/functions';
import { makeRequest, makeContext, parseBody, sampleUserRecord } from './helpers';

jest.mock('../shared/cosmosDbService', () => ({
  CosmosDBService: {
    getUserEmailLookupContainer: jest.fn(() => ({})),
    getUsersContainer: jest.fn(() => ({})),
    getRefreshTokensContainer: jest.fn(() => ({})),
    getItem: jest.fn(),
    createItem: jest.fn(),
  },
}));

jest.mock('bcryptjs', () => ({
  hash: jest.fn().mockResolvedValue('$2a$10$hashedpassword'),
  compare: jest.fn().mockResolvedValue(true),
}));

// Use real JWT generation with default dev secret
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
import bcrypt from 'bcryptjs';
import '../functions/loginUser/index';

const mockGetItem = CosmosDBService.getItem as jest.Mock;
const mockCreateItem = CosmosDBService.createItem as jest.Mock;
const mockCompare = bcrypt.compare as jest.Mock;

function mockDefaultLoginReads(): void {
  mockGetItem.mockImplementation(async (_container, itemId: string) => {
    if (itemId === sampleUserRecord.email) {
      return { id: sampleUserRecord.email, userId: sampleUserRecord.id, createdAt: sampleUserRecord.createdAt };
    }

    if (itemId === sampleUserRecord.id) {
      return sampleUserRecord;
    }

    throw { code: 404 };
  });
}

describe('loginUser endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('LoginUser');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    mockGetItem.mockReset();
    mockCreateItem.mockReset();
    mockCompare.mockReset();
    mockDefaultLoginReads();
    mockCreateItem.mockResolvedValue({});
    mockCompare.mockResolvedValue(true);
  });

  // ── Happy path ───────────────────────────────────────────────────────────
  it('should return 200 with cookies on successful login', async () => {
    const req = makeRequest({
      body: { email: 'testuser@example.com', password: 'secret123' },
    });

    const response = await handler(req, ctx);

    expect(response.status).toBe(200);
    const body = parseBody(response);
    expect(body.data.user).toBeDefined();
    expect(body.data.user.passwordHash).toBeUndefined();
    expect(body.data.user.email).toBe('testuser@example.com');
    expect(response.cookies).toHaveLength(2);
    expect(response.cookies[0].name).toBe('auth_token');
    expect(response.cookies[1].name).toBe('refresh_token');
  });

  it('should set httpOnly cookies', async () => {
    const req = makeRequest({
      body: { email: 'testuser@example.com', password: 'secret123' },
    });

    const response = await handler(req, ctx);

    expect(response.cookies[0].httpOnly).toBe(true);
    expect(response.cookies[1].httpOnly).toBe(true);
  });

  // ── Missing fields (400) ─────────────────────────────────────────────────
  it('should return 400 when email is missing', async () => {
    const req = makeRequest({ body: { password: 'secret' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('El correo electrónico y la contraseña son obligatorios');
  });

  it('should return 400 when password is missing', async () => {
    const req = makeRequest({ body: { email: 'user@example.com' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
  });

  it('should return 400 when email is invalid', async () => {
    const req = makeRequest({ body: { email: 'not-an-email', password: 'secret123' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('Se requiere un correo electrónico válido');
  });

  it('should return 400 when body is empty', async () => {
    const req = makeRequest({ body: {} });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
  });

  it('should return 400 for invalid JSON', async () => {
    const req = {
      headers: { get: () => null },
      params: {},
      query: { get: () => null },
      json: async () => { throw new SyntaxError('Bad JSON'); },
    };
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('Formato JSON inválido');
  });

  // ── Auth errors (401) ────────────────────────────────────────────────────
  it('should return 401 when user is not found', async () => {
    mockGetItem.mockReset().mockRejectedValueOnce(new Error('Item not found: unknown'));

    const req = makeRequest({ body: { email: 'unknown@example.com', password: 'pass' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(401);
    expect(parseBody(response).error).toBe('Credenciales inválidas');
  });

  it('should return 401 when account is deactivated', async () => {
    mockGetItem
      .mockReset()
      .mockResolvedValueOnce({ id: sampleUserRecord.email, userId: sampleUserRecord.id })
      .mockResolvedValueOnce({ ...sampleUserRecord, isActive: false });

    const req = makeRequest({ body: { email: 'testuser@example.com', password: 'pass' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(401);
    expect(parseBody(response).error).toContain('desactivada');
  });

  it('should return 401 when password is incorrect', async () => {
    mockGetItem
      .mockReset()
      .mockResolvedValueOnce({ id: sampleUserRecord.email, userId: sampleUserRecord.id })
      .mockResolvedValueOnce(sampleUserRecord);
    mockCompare.mockResolvedValueOnce(false);

    const req = makeRequest({ body: { email: 'testuser@example.com', password: 'wrongpass' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(401);
    expect(parseBody(response).error).toBe('Credenciales inválidas');
  });

  it('should return 401 when lookup exists but user document is missing', async () => {
    mockGetItem.mockImplementation(async (_container, itemId: string) => {
      if (itemId === sampleUserRecord.email) {
        return { id: sampleUserRecord.email, userId: sampleUserRecord.id, createdAt: sampleUserRecord.createdAt };
      }

      throw new Error(`Item not found: ${sampleUserRecord.id}`);
    });

    const req = makeRequest({ body: { email: 'testuser@example.com', password: 'pass' } });
    const response = await handler(req, ctx);

    expect(response.status).toBe(401);
    expect(parseBody(response).error).toBe('Credenciales inválidas');
  });

  // ── Server error (500) ───────────────────────────────────────────────────
  it('should return 500 when database throws', async () => {
    mockGetItem.mockReset().mockRejectedValueOnce(new Error('DB error'));

    const req = makeRequest({ body: { email: 'testuser@example.com', password: 'pass' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('Error al iniciar sesión');
  });

  it('should return 500 when token creation fails', async () => {
    mockGetItem
      .mockReset()
      .mockResolvedValueOnce({ id: sampleUserRecord.email, userId: sampleUserRecord.id })
      .mockResolvedValueOnce(sampleUserRecord);
    mockCreateItem.mockRejectedValueOnce(new Error('Token store failed'));

    const req = makeRequest({ body: { email: 'testuser@example.com', password: 'pass' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(500);
  });

  it('should return 401 when email lookup exists but user document is missing', async () => {
    mockGetItem
      .mockReset()
      .mockResolvedValueOnce({ id: sampleUserRecord.email, userId: sampleUserRecord.id })
      .mockRejectedValueOnce(new Error(`Item not found: ${sampleUserRecord.id}`));

    const req = makeRequest({ body: { email: 'testuser@example.com', password: 'pass' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(401);
    expect(parseBody(response).error).toBe('Credenciales inválidas');
  });
});
