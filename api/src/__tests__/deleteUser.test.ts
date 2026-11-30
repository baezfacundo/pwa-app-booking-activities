import { getHandler } from '@azure/functions';
import { makeRequest, makeContext, parseBody, mockMemberUser, mockAdminUser, sampleUserRecord } from './helpers';

jest.mock('../shared/authMiddleware', () => ({
  requireAuth: jest.fn(),
}));

jest.mock('../shared/cosmosDbService', () => ({
  CosmosDBService: {
    getUsersContainer: jest.fn(() => ({})),
    getWeeklyRosterContainer: jest.fn(() => ({})),
    getUserMovementsContainer: jest.fn(() => ({ items: { bulk: jest.fn() } })),
    getUserEmailLookupContainer: jest.fn(() => ({})),
    getItem: jest.fn(),
    deleteItem: jest.fn(),
    replaceItem: jest.fn(),
    executeQuery: jest.fn(() => Promise.resolve([])),
  },
}));

import { requireAuth } from '../shared/authMiddleware';
import { CosmosDBService } from '../shared/cosmosDbService';
import '../functions/deleteUser/index';

const mockRequireAuth = requireAuth as jest.Mock;
const mockGetItem = CosmosDBService.getItem as jest.Mock;
const mockDeleteItem = CosmosDBService.deleteItem as jest.Mock;
const mockReplaceItem = CosmosDBService.replaceItem as jest.Mock;
const mockExecuteQuery = CosmosDBService.executeQuery as jest.Mock;

describe('deleteUser endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('DeleteUser');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockMemberUser));
    mockGetItem.mockResolvedValue(sampleUserRecord);
    mockDeleteItem.mockResolvedValue(undefined);
  });

  // ── Happy path ───────────────────────────────────────────────────────────
  it('should return 200 when user deletes their own account', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
    });

    const response = await handler(req, ctx);

    expect(response.status).toBe(200);
    expect(parseBody(response).data.message).toBe('User deleted successfully');
  });

  it('should call deleteItem with correct arguments', async () => {
    const req = makeRequest({ params: { userId: 'user-123' } });

    await handler(req, ctx);

    expect(mockDeleteItem).toHaveBeenCalledWith(
      expect.anything(),
      'user-123', // item id
      'user-123'  // partition key
    );
  });

  it('should allow admin to delete any user', async () => {
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockAdminUser));
    mockGetItem.mockResolvedValue({ ...sampleUserRecord, userId: 'other-user', id: 'other-user' });

    const req = makeRequest({ params: { userId: 'other-user' } });
    const response = await handler(req, ctx);

    expect(response.status).toBe(200);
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
  it('should return 403 when user tries to delete another user account', async () => {
    const req = makeRequest({ params: { userId: 'other-user-999' } });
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
    expect(parseBody(response).error).toBe('Usuario no encontrado');
  });

  // ── Server error (500) ───────────────────────────────────────────────────
  it('should return 500 when database query throws', async () => {
    mockGetItem.mockRejectedValueOnce(new Error('DB error'));

    const req = makeRequest({ params: { userId: 'user-123' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('Error al eliminar el usuario');
  });

  it('should return 500 when deleteItem throws', async () => {
    mockDeleteItem.mockRejectedValueOnce(new Error('Delete failed'));

    const req = makeRequest({ params: { userId: 'user-123' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(500);
  });
});

describe('deleteUser - cascade side-effects', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('DeleteUser');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockMemberUser));
    mockDeleteItem.mockResolvedValue(undefined);
    mockExecuteQuery.mockResolvedValue([]);
  });

  it('removes user from each weekly roster slot listed in defaultSchedule', async () => {
    const userWithSchedule = {
      ...sampleUserRecord,
      defaultSchedule: [
        { day: 'thursday', time: '08:00' },
        { day: 'friday', time: '17:00' },
      ],
    };
    const rosterThursday = { id: 'thursday|08:00', dayOfWeek: 'thursday', users: [{ userId: 'user-123' }], totalUsers: 1 };
    const rosterFriday = { id: 'friday|17:00', dayOfWeek: 'friday', users: [{ userId: 'user-123' }], totalUsers: 1 };

    mockGetItem
      .mockResolvedValueOnce(userWithSchedule)
      .mockResolvedValueOnce(rosterThursday)
      .mockResolvedValueOnce(rosterFriday);

    const req = makeRequest({ params: { userId: 'user-123' } });
    await handler(req, ctx);

    expect(mockReplaceItem).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ id: 'thursday|08:00', users: [], totalUsers: 0 }),
      'thursday',
    );
    expect(mockReplaceItem).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ id: 'friday|17:00', users: [], totalUsers: 0 }),
      'friday',
    );
  });

  it('deletes user movements as part of deletion', async () => {
    mockGetItem.mockResolvedValueOnce(sampleUserRecord);
    mockExecuteQuery.mockResolvedValueOnce([{ id: 'mov-1' }, { id: 'mov-2' }]);

    const req = makeRequest({ params: { userId: 'user-123' } });
    const response = await handler(req, ctx);

    expect(response.status).toBe(200);
    expect(mockExecuteQuery).toHaveBeenCalledWith(
      expect.anything(),
      expect.stringContaining('userId'),
      expect.arrayContaining([{ name: '@userId', value: 'user-123' }]),
    );
  });

  it('skips roster slot removal gracefully when slot is not found', async () => {
    const userWithSchedule = {
      ...sampleUserRecord,
      defaultSchedule: [{ day: 'saturday', time: '10:00' }],
    };

    mockGetItem
      .mockResolvedValueOnce(userWithSchedule)
      .mockRejectedValueOnce(new Error('Item not found: saturday|10:00'));

    const req = makeRequest({ params: { userId: 'user-123' } });
    const response = await handler(req, ctx);

    expect(response.status).toBe(200);
    expect(mockReplaceItem).not.toHaveBeenCalled();
  });

  it('does not touch roster when user has an empty defaultSchedule', async () => {
    mockGetItem.mockResolvedValueOnce({ ...sampleUserRecord, defaultSchedule: [] });

    const req = makeRequest({ params: { userId: 'user-123' } });
    await handler(req, ctx);

    expect(mockReplaceItem).not.toHaveBeenCalled();
    // getItem called only once for user fetch
    expect(mockGetItem).toHaveBeenCalledTimes(1);
  });
});
