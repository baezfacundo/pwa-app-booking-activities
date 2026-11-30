import { getHandler } from '@azure/functions';
import { makeRequest, makeContext, parseBody, mockMemberUser, mockAdminUser, sampleUserRecord } from './helpers';

jest.mock('../shared/authMiddleware', () => ({
  requireAuth: jest.fn(),
}));

jest.mock('../shared/cosmosDbService', () => ({
  CosmosDBService: {
    getUsersContainer: jest.fn(() => ({})),
    getWeeklyRosterContainer: jest.fn(() => ({})),
    getItem: jest.fn(),
    updateItem: jest.fn(),
  },
}));

import { requireAuth } from '../shared/authMiddleware';
import { CosmosDBService } from '../shared/cosmosDbService';
import '../functions/reactivateUser/index';

const mockRequireAuth = requireAuth as jest.Mock;
const mockGetWeeklyRosterContainer = CosmosDBService.getWeeklyRosterContainer as jest.Mock;
const mockGetItem = CosmosDBService.getItem as jest.Mock;
const mockUpdateItem = CosmosDBService.updateItem as jest.Mock;

const deactivatedUser = { ...sampleUserRecord, isActive: false, deactivatedAt: '2024-01-01T00:00:00Z' };
const activeUser = { ...sampleUserRecord, isActive: true };

describe('reactivateUser endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('ReactivateUser');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    // Must be admin by default (only admins can reactivate)
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockAdminUser));
    mockGetItem.mockResolvedValue(deactivatedUser);
    mockUpdateItem.mockResolvedValue({ ...sampleUserRecord, isActive: true });
  });

  // ── Happy path ───────────────────────────────────────────────────────────
  it('should return 200 when admin reactivates a user', async () => {
    const req = makeRequest({ params: { userId: 'user-123' } });

    const response = await handler(req, ctx);

    expect(response.status).toBe(200);
    expect(parseBody(response).data.passwordHash).toBeUndefined();
  });

  it('should call updateItem with isActive: true', async () => {
    const req = makeRequest({ params: { userId: 'user-123' } });

    await handler(req, ctx);

    expect(mockUpdateItem).toHaveBeenCalledWith(
      expect.anything(),
      'user-123',
      'user-123',
      expect.arrayContaining([
        { op: 'set', path: '/isActive', value: true },
      ])
    );
  });

  it('should not auto-add the user to weekly roster on reactivation', async () => {
    const req = makeRequest({ params: { userId: 'user-123' } });

    await handler(req, ctx);

    expect(mockGetWeeklyRosterContainer).not.toHaveBeenCalled();
  });

  it('should remove deactivatedAt field when present', async () => {
    const req = makeRequest({ params: { userId: 'user-123' } });

    await handler(req, ctx);

    expect(mockUpdateItem).toHaveBeenCalledWith(
      expect.anything(),
      expect.any(String),
      expect.any(String),
      expect.arrayContaining([
        { op: 'remove', path: '/deactivatedAt' },
      ])
    );
  });

  it('should not include remove op when deactivatedAt is not present', async () => {
    // User without deactivatedAt field
    mockGetItem.mockResolvedValueOnce({ ...sampleUserRecord, isActive: false });

    const req = makeRequest({ params: { userId: 'user-123' } });
    await handler(req, ctx);

    const callArgs = mockUpdateItem.mock.calls[0][3];
    const hasRemoveOp = callArgs.some((op: any) => op.op === 'remove');
    expect(hasRemoveOp).toBe(false);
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
    const req = makeRequest({ params: {} });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('El ID de usuario es obligatorio');
  });

  // ── Forbidden (403) ──────────────────────────────────────────────────────
  it('should return 403 when non-admin tries to reactivate a user', async () => {
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockMemberUser));

    const req = makeRequest({ params: { userId: 'user-123' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(403);
    expect(parseBody(response).error).toBe('Acceso denegado');
  });

  // ── Not found (404) ──────────────────────────────────────────────────────
  it('should return 404 when user is not found', async () => {
    mockGetItem.mockRejectedValueOnce(new Error('Not found'));

    const req = makeRequest({ params: { userId: 'user-123' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(404);
  });

  // ── Conflict (409) ───────────────────────────────────────────────────────
  it('should return 409 when user is already active', async () => {
    mockGetItem.mockResolvedValueOnce(activeUser);

    const req = makeRequest({ params: { userId: 'user-123' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(409);
    expect(parseBody(response).error).toBe('El usuario ya está activo');
  });

  // ── Server error (500) ───────────────────────────────────────────────────
  it('should return 500 when database throws', async () => {
    mockGetItem.mockRejectedValueOnce(new Error('DB error'));

    const req = makeRequest({ params: { userId: 'user-123' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('Error al reactivar el usuario');
  });
});
