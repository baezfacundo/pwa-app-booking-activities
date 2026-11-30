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
import '../functions/getCurrentUser/index';

const mockRequireAuth = requireAuth as jest.Mock;
const mockGetItem = CosmosDBService.getItem as jest.Mock;

describe('getCurrentUser endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('GetCurrentUser');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    // Default: auth succeeds, call the inner handler
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockMemberUser));
    mockGetItem.mockResolvedValue(sampleUserRecord);
  });

  // ── Happy path ───────────────────────────────────────────────────────────
  it('should return 200 with current user data', async () => {
    const req = makeRequest({
      headers: { cookie: 'auth_token=validtoken' },
    });

    const response = await handler(req, ctx);

    expect(response.status).toBe(200);
    const body = parseBody(response);
    expect(body.data).toBeDefined();
    expect(body.data.email).toBe('testuser@example.com');
    expect(body.data.passwordHash).toBeUndefined();
  });

  it('should fetch by the userId from JWT payload', async () => {
    const req = makeRequest({ headers: { cookie: 'auth_token=validtoken' } });

    await handler(req, ctx);

    expect(mockGetItem).toHaveBeenCalledWith(
      expect.anything(),
      mockMemberUser.user_id,
      mockMemberUser.user_id
    );
  });

  // ── Missing auth (401) ───────────────────────────────────────────────────
  it('should return 401 when not authenticated', async () => {
    mockRequireAuth.mockResolvedValueOnce({
      status: 401,
      headers: {},
      body: JSON.stringify({ error: 'Autenticación requerida' }),
    });

    const req = makeRequest({ headers: {} });
    const response = await handler(req, ctx);
    expect(response.status).toBe(401);
  });

  // ── Not found (404) ──────────────────────────────────────────────────────
  it('should return 404 when user is not found in database', async () => {
    mockGetItem.mockRejectedValueOnce(new Error('Not found'));

    const req = makeRequest({ headers: { cookie: 'auth_token=validtoken' } });
    const response = await handler(req, ctx);

    expect(response.status).toBe(404);
    expect(parseBody(response).error).toBe('Usuario no encontrado');
  });

  // ── Server error (500) ───────────────────────────────────────────────────
  it('should return 500 when database throws', async () => {
    mockGetItem.mockRejectedValueOnce(new Error('DB error'));

    const req = makeRequest({ headers: { cookie: 'auth_token=validtoken' } });
    const response = await handler(req, ctx);

    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('Error al obtener la información del usuario');
  });
});
