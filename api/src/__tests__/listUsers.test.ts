import { getHandler } from '@azure/functions';
import { makeRequest, makeContext, parseBody, mockMemberUser, mockAdminUser, sampleUserRecord } from './helpers';

jest.mock('../shared/authMiddleware', () => ({
  requireAuth: jest.fn(),
}));

jest.mock('../shared/cosmosDbService', () => ({
  CosmosDBService: {
    getUsersContainer: jest.fn(() => ({})),
    executeQuery: jest.fn(),
  },
}));

import { requireAuth } from '../shared/authMiddleware';
import { CosmosDBService } from '../shared/cosmosDbService';
import '../functions/listUsers/index';

const mockRequireAuth = requireAuth as jest.Mock;
const mockExecuteQuery = CosmosDBService.executeQuery as jest.Mock;

const sampleUserList = [
  sampleUserRecord,
  { ...sampleUserRecord, id: 'user-456', email: 'second@example.com', firstName: 'Second', passwordHash: 'hash' },
];

describe('listUsers endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('ListUsers');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockAdminUser));
    mockExecuteQuery.mockResolvedValue(sampleUserList);
  });

  // ── Happy path ─────────────────────────────────────────────────────────────
  it('should return 200 with list of users when admin', async () => {
    const req = makeRequest({ headers: { cookie: 'auth_token=admintoken' } });

    const response = await handler(req, ctx);

    expect(response.status).toBe(200);
    const body = parseBody(response);
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.data).toHaveLength(2);
  });

  it('should strip passwordHash from every user', async () => {
    const req = makeRequest({ headers: { cookie: 'auth_token=admintoken' } });

    const response = await handler(req, ctx);

    const body = parseBody(response);
    body.data.forEach((user: Record<string, unknown>) => {
      expect(user.passwordHash).toBeUndefined();
    });
  });

  it('should query all users from the container', async () => {
    const req = makeRequest({ headers: { cookie: 'auth_token=admintoken' } });

    await handler(req, ctx);

    expect(mockExecuteQuery).toHaveBeenCalledWith(
      expect.anything(),
      'SELECT * FROM c'
    );
  });

  it('should return an empty array when no users exist', async () => {
    mockExecuteQuery.mockResolvedValueOnce([]);
    const req = makeRequest({ headers: { cookie: 'auth_token=admintoken' } });

    const response = await handler(req, ctx);

    expect(response.status).toBe(200);
    const body = parseBody(response);
    expect(body.data).toEqual([]);
  });

  // ── Missing auth (401) ────────────────────────────────────────────────────
  it('should return 401 when not authenticated', async () => {
    mockRequireAuth.mockResolvedValueOnce({
      status: 401,
      headers: {},
      body: JSON.stringify({ error: 'Autenticación requerida' }),
    });

    const req = makeRequest({});
    const response = await handler(req, ctx);
    expect(response.status).toBe(401);
  });

  // ── Forbidden (403) ───────────────────────────────────────────────────────
  it('should return 403 when user is not an admin', async () => {
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockMemberUser));

    const req = makeRequest({ headers: { cookie: 'auth_token=membertoken' } });
    const response = await handler(req, ctx);

    expect(response.status).toBe(403);
    expect(parseBody(response).error).toBe('Acceso denegado');
  });

  // ── Server error (500) ────────────────────────────────────────────────────
  it('should return 500 when database query throws', async () => {
    mockExecuteQuery.mockRejectedValueOnce(new Error('DB error'));

    const req = makeRequest({ headers: { cookie: 'auth_token=admintoken' } });
    const response = await handler(req, ctx);

    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('Error al listar los usuarios');
  });
});
