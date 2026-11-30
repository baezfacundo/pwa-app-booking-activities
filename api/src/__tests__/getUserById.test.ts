import { getHandler } from '@azure/functions';
import { makeRequest, makeContext, parseBody, mockMemberUser, sampleUserRecord } from './helpers';

jest.mock('../shared/authMiddleware', () => ({
  requireAuth: jest.fn(),
}));

jest.mock('../shared/cosmosDbService', () => ({
  CosmosDBService: {
    getUsersContainer: jest.fn(() => ({})),
    getItem: jest.fn(),
  },
}));

import { requireAuth } from '../shared/authMiddleware';
import { CosmosDBService } from '../shared/cosmosDbService';
import '../functions/getUserById/index';

const mockRequireAuth = requireAuth as jest.Mock;
const mockGetItem = CosmosDBService.getItem as jest.Mock;

describe('getUserById endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('GetUserById');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockMemberUser));
    mockGetItem.mockResolvedValue(sampleUserRecord);
  });

  // ── Happy path ───────────────────────────────────────────────────────────
  it('should return 200 with user data when id is valid', async () => {
    const req = makeRequest({
      headers: { cookie: 'auth_token=validtoken' },
      params: { userId: 'user-123' },
    });

    const response = await handler(req, ctx);

    expect(response.status).toBe(200);
    const body = parseBody(response);
    expect(body.data.id).toBe('user-123');
    expect(body.data.passwordHash).toBeUndefined();
  });

  it('should fetch by the userId param', async () => {
    const req = makeRequest({
      headers: { cookie: 'auth_token=validtoken' },
      params: { userId: 'user-123' },
    });

    await handler(req, ctx);

    expect(mockGetItem).toHaveBeenCalledWith(
      expect.anything(),
      'user-123',
      'user-123'
    );
  });

  // ── Missing auth (401) ───────────────────────────────────────────────────
  it('should return 401 when not authenticated', async () => {
    mockRequireAuth.mockResolvedValueOnce({
      status: 401,
      headers: {},
      body: JSON.stringify({ error: 'Autenticación requerida' }),
    });

    const req = makeRequest({ params: { userId: 'user-123' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(401);
  });

  // ── Validation error (400) ───────────────────────────────────────────────
  it('should return 400 when userId param is missing', async () => {
    const req = makeRequest({
      headers: { cookie: 'auth_token=validtoken' },
      params: {},
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('El ID de usuario es obligatorio');
  });

  // ── Not found (404) ──────────────────────────────────────────────────────
  it('should return 404 when user is not found', async () => {
    mockGetItem.mockRejectedValueOnce(new Error('Not found'));

    const req = makeRequest({
      headers: { cookie: 'auth_token=validtoken' },
      params: { userId: 'nonexistent' },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(404);
    expect(parseBody(response).error).toBe('Usuario no encontrado');
  });

  // ── Server error (500) ───────────────────────────────────────────────────
  it('should return 500 when database throws', async () => {
    mockGetItem.mockRejectedValueOnce(new Error('DB error'));

    const req = makeRequest({
      headers: { cookie: 'auth_token=validtoken' },
      params: { userId: 'user-123' },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('Error al obtener el usuario');
  });
});
