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
    executeQuery: jest.fn(() => Promise.resolve([])),
    replaceItem: jest.fn(),
    getItem: jest.fn(),
    updateItem: jest.fn(),
  },
}));

import { requireAuth } from '../shared/authMiddleware';
import { CosmosDBService } from '../shared/cosmosDbService';
import '../functions/deactivateUser/index';

const mockRequireAuth = requireAuth as jest.Mock;
const mockGetItem = CosmosDBService.getItem as jest.Mock;
const mockUpdateItem = CosmosDBService.updateItem as jest.Mock;
const mockReplaceItem = CosmosDBService.replaceItem as jest.Mock;

const activeUser = { ...sampleUserRecord, isActive: true };
const deactivatedUser = { ...sampleUserRecord, isActive: false };

describe('deactivateUser endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('DeactivateUser');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockMemberUser));
    mockGetItem.mockResolvedValue(activeUser);
    mockUpdateItem.mockResolvedValue({ ...activeUser, isActive: false, deactivatedAt: new Date().toISOString() });
  });

  // ── Happy path ───────────────────────────────────────────────────────────
  it('should return 200 when user deactivates own account', async () => {
    const req = makeRequest({ params: { userId: 'user-123' } });

    const response = await handler(req, ctx);

    expect(response.status).toBe(200);
    expect(parseBody(response).data.passwordHash).toBeUndefined();
  });

  it('should call updateItem with isActive: false and deactivatedAt', async () => {
    const req = makeRequest({ params: { userId: 'user-123' } });

    await handler(req, ctx);

    expect(mockUpdateItem).toHaveBeenCalledWith(
      expect.anything(),
      'user-123',
      'user-123',
      expect.arrayContaining([
        { op: 'set', path: '/isActive', value: false },
        expect.objectContaining({ op: 'set', path: '/deactivatedAt' }),
      ])
    );
  });

  it('should allow admin to deactivate any user', async () => {
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockAdminUser));
    mockGetItem.mockResolvedValue({ ...activeUser, userId: 'target-user', id: 'target-user' });

    const req = makeRequest({ params: { userId: 'target-user' } });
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
  it('should return 403 when non-admin user tries to deactivate another account', async () => {
    const req = makeRequest({ params: { userId: 'other-user-999' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(403);
  });

  // ── Not found (404) ──────────────────────────────────────────────────────
  it('should return 404 when user is not found', async () => {
    mockGetItem.mockRejectedValueOnce(new Error('Not found'));

    const req = makeRequest({ params: { userId: 'user-123' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(404);
  });

  // ── Conflict (409) ───────────────────────────────────────────────────────
  it('should return 409 when user is already deactivated', async () => {
    mockGetItem.mockResolvedValueOnce(deactivatedUser);

    const req = makeRequest({ params: { userId: 'user-123' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(409);
    expect(parseBody(response).error).toBe('El usuario ya está desactivado');
  });

  // ── Server error (500) ───────────────────────────────────────────────────
  it('should return 500 when database throws', async () => {
    mockGetItem.mockRejectedValueOnce(new Error('DB error'));

    const req = makeRequest({ params: { userId: 'user-123' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('Error al desactivar el usuario');
  });
});

describe('deactivateUser - cascade side-effects', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('DeactivateUser');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockMemberUser));
    mockUpdateItem.mockResolvedValue({ ...activeUser, isActive: false });
  });

  it('removes user from each weekly roster slot listed in defaultSchedule', async () => {
    const userWithSchedule = {
      ...activeUser,
      defaultSchedule: [
        { day: 'monday', time: '09:00' },
        { day: 'wednesday', time: '11:00' },
      ],
    };
    const rosterMonday = { id: 'monday|09:00', dayOfWeek: 'monday', users: [{ userId: 'user-123' }], totalUsers: 1 };
    const rosterWednesday = { id: 'wednesday|11:00', dayOfWeek: 'wednesday', users: [{ userId: 'user-123' }], totalUsers: 1 };

    mockGetItem
      .mockResolvedValueOnce(userWithSchedule)   // fetch user
      .mockResolvedValueOnce(rosterMonday)        // fetch roster monday|09:00
      .mockResolvedValueOnce(rosterWednesday);    // fetch roster wednesday|11:00

    const req = makeRequest({ params: { userId: 'user-123' } });
    await handler(req, ctx);

    expect(mockReplaceItem).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ id: 'monday|09:00', users: [], totalUsers: 0 }),
      'monday',
    );
    expect(mockReplaceItem).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ id: 'wednesday|11:00', users: [], totalUsers: 0 }),
      'wednesday',
    );
  });

  it('clears defaultSchedule to [] in the deactivation patch', async () => {
    const userWithSchedule = {
      ...activeUser,
      defaultSchedule: [{ day: 'friday', time: '10:00' }],
    };
    const rosterDoc = { id: 'friday|10:00', dayOfWeek: 'friday', users: [{ userId: 'user-123' }], totalUsers: 1 };

    mockGetItem
      .mockResolvedValueOnce(userWithSchedule)
      .mockResolvedValueOnce(rosterDoc);

    const req = makeRequest({ params: { userId: 'user-123' } });
    await handler(req, ctx);

    expect(mockUpdateItem).toHaveBeenCalledWith(
      expect.anything(),
      'user-123',
      'user-123',
      expect.arrayContaining([{ op: 'set', path: '/defaultSchedule', value: [] }]),
    );
  });

  it('skips roster slot removal gracefully when the slot document is not found', async () => {
    const userWithSchedule = {
      ...activeUser,
      defaultSchedule: [{ day: 'tuesday', time: '14:00' }],
    };

    mockGetItem
      .mockResolvedValueOnce(userWithSchedule)
      .mockRejectedValueOnce(new Error('Item not found: tuesday|14:00'));

    const req = makeRequest({ params: { userId: 'user-123' } });
    const response = await handler(req, ctx);

    expect(response.status).toBe(200);
    expect(mockReplaceItem).not.toHaveBeenCalled();
  });

  it('does not call replaceItem on roster slot when user is not listed in it', async () => {
    const userWithSchedule = {
      ...activeUser,
      defaultSchedule: [{ day: 'monday', time: '09:00' }],
    };
    const rosterDoc = {
      id: 'monday|09:00',
      dayOfWeek: 'monday',
      users: [{ userId: 'other-user-999' }],
      totalUsers: 1,
    };

    mockGetItem
      .mockResolvedValueOnce(userWithSchedule)
      .mockResolvedValueOnce(rosterDoc);

    const req = makeRequest({ params: { userId: 'user-123' } });
    await handler(req, ctx);

    expect(mockReplaceItem).not.toHaveBeenCalled();
  });

  it('does nothing to roster when user has an empty defaultSchedule', async () => {
    mockGetItem.mockResolvedValueOnce({ ...activeUser, defaultSchedule: [] });

    const req = makeRequest({ params: { userId: 'user-123' } });
    await handler(req, ctx);

    expect(mockReplaceItem).not.toHaveBeenCalled();
    // getItem called only once for user fetch
    expect(mockGetItem).toHaveBeenCalledTimes(1);
  });
});
