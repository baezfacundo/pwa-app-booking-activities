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
    replaceItem: jest.fn(),
    updateItem: jest.fn(),
  },
}));

import { requireAuth } from '../shared/authMiddleware';
import { CosmosDBService } from '../shared/cosmosDbService';
import '../functions/updateUserSchedule/index';

const mockRequireAuth = requireAuth as jest.Mock;
const mockGetItem = CosmosDBService.getItem as jest.Mock;
const mockReplaceItem = CosmosDBService.replaceItem as jest.Mock;
const mockUpdateItem = CosmosDBService.updateItem as jest.Mock;

const validSchedule = [
  { day: 'monday', time: '09:00' },
  { day: 'wednesday', time: '18:30' },
];

describe('updateUserSchedule endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('UpdateUserSchedule');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockMemberUser));
    mockGetItem.mockImplementation(async (_container, id) => {
      if (id === 'user-123') {
        return sampleUserRecord;
      }

      if (typeof id === 'string' && id.includes('|')) {
        const dayOfWeek = id.split('|')[0] ?? 'monday';
        return {
          id,
          dayOfWeek,
          capacity: 7,
          users: [],
          totalUsers: 0,
        };
      }

      throw new Error(`Item not found: ${id}`);
    });

    mockReplaceItem.mockImplementation(async (_container, item) => item);
    mockUpdateItem.mockResolvedValue({ ...sampleUserRecord, defaultSchedule: validSchedule });
  });

  // ── Happy path ───────────────────────────────────────────────────────────
  it('should return 200 with updated schedule', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { defaultSchedule: validSchedule },
    });

    const response = await handler(req, ctx);

    expect(response.status).toBe(200);
    expect(mockUpdateItem).toHaveBeenCalledWith(
      expect.anything(),
      expect.any(String),
      'user-123',
      expect.arrayContaining([
        { op: 'set', path: '/defaultSchedule', value: validSchedule },
      ])
    );
  });

  it('should accept an empty schedule array', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { defaultSchedule: [] },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(200);
  });

  it('should also update weeklyLimit when provided alongside schedule', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { defaultSchedule: validSchedule, weeklyLimit: 5 },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(200);
    expect(mockUpdateItem).toHaveBeenCalledWith(
      expect.anything(),
      expect.any(String),
      expect.any(String),
      expect.arrayContaining([
        { op: 'set', path: '/weeklyLimit', value: 5 },
      ])
    );
  });

  it('should allow admin to update any user schedule', async () => {
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockAdminUser));

    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { defaultSchedule: validSchedule },
    });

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

    const req = makeRequest({ params: { userId: 'user-123' }, body: { defaultSchedule: [] } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(401);
  });

  // ── Validation errors (400) ──────────────────────────────────────────────
  it('should return 400 when userId param is missing', async () => {
    const req = makeRequest({ params: {}, body: { defaultSchedule: [] } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('El ID de usuario es obligatorio');
  });

  it('should return 400 for invalid JSON', async () => {
    const req = {
      headers: { get: () => null },
      params: { userId: 'user-123' },
      query: { get: () => null },
      json: async () => { throw new SyntaxError('Bad JSON'); },
    };
    mockRequireAuth.mockImplementation((req: any, _ctx: any, h: any) => h(req, _ctx, mockMemberUser));
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('Formato JSON inválido');
  });

  it('should return 400 when defaultSchedule is not an array', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { defaultSchedule: 'not-an-array' },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toContain('defaultSchedule debe ser un arreglo');
  });

  it('should return 400 when defaultSchedule is null', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { defaultSchedule: null },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
  });

  it('should return 400 when a schedule entry is missing "day" field', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { defaultSchedule: [{ time: '09:00' }] }, // missing day
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toContain('día válido');
  });

  it('should return 400 when a schedule entry is missing "time" field', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { defaultSchedule: [{ day: 'monday' }] }, // missing time
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
  });

  it('should return 400 when schedule entry has non-string day', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { defaultSchedule: [{ day: 1, time: '09:00' }] },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
  });

  it('should return 400 when schedule entry has invalid day id', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { defaultSchedule: [{ day: 'lunes', time: '09:00' }] },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toContain('día válido');
  });

  it('should return 400 when weeklyLimit is out of range in schedule update', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { defaultSchedule: [], weeklyLimit: 200 },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
  });

  it('should return 400 when weeklyLimit is a float in schedule update', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { defaultSchedule: [], weeklyLimit: 2.7 },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
  });

  // ── Forbidden (403) ──────────────────────────────────────────────────────
  it('should return 403 when user tries to update another user schedule', async () => {
    const req = makeRequest({
      params: { userId: 'other-user-999' },
      body: { defaultSchedule: validSchedule },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(403);
  });

  // ── Weekly limit enforcement (400) ──────────────────────────────────────
  it('should return 400 when schedule exceeds the user weeklyLimit', async () => {
    mockGetItem.mockResolvedValueOnce({ ...sampleUserRecord, weeklyLimit: 2 });

    const req = makeRequest({
      params: { userId: 'user-123' },
      body: {
        defaultSchedule: [
          { day: 'monday', time: '09:00' },
          { day: 'wednesday', time: '09:00' },
          { day: 'friday', time: '09:00' },
        ],
      },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toMatch(/límite semanal/i);
  });

  it('should accept a schedule exactly at the weeklyLimit', async () => {
    mockGetItem.mockResolvedValueOnce({ ...sampleUserRecord, weeklyLimit: 2 });
    mockUpdateItem.mockResolvedValueOnce({ ...sampleUserRecord, weeklyLimit: 2 });

    const req = makeRequest({
      params: { userId: 'user-123' },
      body: {
        defaultSchedule: [
          { day: 'monday', time: '09:00' },
          { day: 'wednesday', time: '09:00' },
        ],
      },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(200);
  });

  it('should use the incoming weeklyLimit when validating schedule length', async () => {
    mockGetItem.mockResolvedValueOnce({ ...sampleUserRecord, weeklyLimit: 5 });

    const req = makeRequest({
      params: { userId: 'user-123' },
      body: {
        // Reducing limit to 1 while sending 2 slots — should be rejected
        weeklyLimit: 1,
        defaultSchedule: [
          { day: 'monday', time: '09:00' },
          { day: 'wednesday', time: '09:00' },
        ],
      },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toMatch(/límite semanal/i);
  });

  it('should not enforce limit when weeklyLimit is 0 (unlimited)', async () => {
    mockGetItem.mockResolvedValueOnce({ ...sampleUserRecord, weeklyLimit: 0 });
    mockUpdateItem.mockResolvedValueOnce({ ...sampleUserRecord, weeklyLimit: 0 });

    const req = makeRequest({
      params: { userId: 'user-123' },
      body: {
        defaultSchedule: [
          { day: 'monday', time: '09:00' },
          { day: 'tuesday', time: '09:00' },
          { day: 'wednesday', time: '09:00' },
          { day: 'thursday', time: '09:00' },
          { day: 'friday', time: '09:00' },
        ],
      },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(200);
  });

  // ── Not found (404) ──────────────────────────────────────────────────────
  it('should return 404 when user is not found', async () => {
    mockGetItem.mockRejectedValueOnce(new Error('Not found'));

    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { defaultSchedule: validSchedule },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(404);
  });

  // ── Server error (500) ───────────────────────────────────────────────────
  it('should return 500 when database throws', async () => {
    mockGetItem.mockRejectedValueOnce(new Error('DB error'));

    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { defaultSchedule: validSchedule },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('Error al actualizar el horario del usuario');
  });

  it('should return 404 when weekly roster slot document is missing', async () => {
    mockGetItem.mockImplementation(async (_container, id) => {
      if (id === 'user-123') {
        return {
          ...sampleUserRecord,
          defaultSchedule: [],
        };
      }

      throw new Error(`Item not found: ${id}`);
    });

    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { defaultSchedule: [{ day: 'tuesday', time: '17:00' }] },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(404);
    expect(parseBody(response).error).toBe('Weekly roster document not found: tuesday|17:00');
  });

  // ── syncUserInWeeklyRoster (roster sync side-effects) ────────────────────
  describe('syncUserInWeeklyRoster via schedule change', () => {
    const userWithSchedule = {
      ...sampleUserRecord,
      defaultSchedule: [{ day: 'monday', time: '09:00' }],
    };

    it('should remove user from old roster slot when that slot is dropped from the new schedule', async () => {
      mockGetItem.mockImplementation(async (_container: any, id: string) => {
        if (id === 'user-123') return { ...userWithSchedule };
        if (id === 'monday|09:00') {
          return {
            id: 'monday|09:00',
            dayOfWeek: 'monday',
            capacity: 7,
            users: [{ userId: 'user-123', firstName: 'Test', lastName: 'User' }],
            totalUsers: 1,
          };
        }
        if (id === 'tuesday|10:00') {
          return { id: 'tuesday|10:00', dayOfWeek: 'tuesday', capacity: 7, users: [], totalUsers: 0 };
        }
        throw new Error(`Item not found: ${id}`);
      });
      mockUpdateItem.mockResolvedValue({ ...userWithSchedule, defaultSchedule: [{ day: 'tuesday', time: '10:00' }] });

      const req = makeRequest({
        params: { userId: 'user-123' },
        body: { defaultSchedule: [{ day: 'tuesday', time: '10:00' }] },
      });

      const response = await handler(req, ctx);
      expect(response.status).toBe(200);

      const slotRemovalCall = (mockUpdateItem.mock.calls as any[][]).find(
        (call) => call[1] === 'monday|09:00',
      );
      expect(slotRemovalCall).toBeTruthy();
      expect(slotRemovalCall![3]).toEqual(
        expect.arrayContaining([{ op: 'set', path: '/users', value: [] }]),
      );
    });

    it('should continue gracefully when the old slot document is not found (404) during removal', async () => {
      mockGetItem.mockImplementation(async (_container: any, id: string) => {
        if (id === 'user-123') return { ...userWithSchedule };
        throw new Error('not found');
      });
      mockUpdateItem.mockResolvedValue({ ...userWithSchedule, defaultSchedule: [] });

      const req = makeRequest({
        params: { userId: 'user-123' },
        body: { defaultSchedule: [] },
      });

      const response = await handler(req, ctx);
      expect(response.status).toBe(200);
    });

    it('should return 500 when a non-404 error occurs while removing user from an old slot', async () => {
      mockGetItem.mockImplementation(async (_container: any, id: string) => {
        if (id === 'user-123') return { ...userWithSchedule };
        throw new Error('DB connection error');
      });

      const req = makeRequest({
        params: { userId: 'user-123' },
        body: { defaultSchedule: [] },
      });

      const response = await handler(req, ctx);
      expect(response.status).toBe(500);
    });

    it('should skip adding a user who is already present in the ensure slot', async () => {
      mockGetItem.mockImplementation(async (_container: any, id: string) => {
        if (id === 'user-123') return { ...userWithSchedule };
        return {
          id: 'monday|09:00',
          dayOfWeek: 'monday',
          capacity: 7,
          users: [{ userId: 'user-123', firstName: 'Test', lastName: 'User' }],
          totalUsers: 1,
        };
      });

      const req = makeRequest({
        params: { userId: 'user-123' },
        body: { defaultSchedule: [{ day: 'monday', time: '09:00' }] },
      });

      const response = await handler(req, ctx);
      expect(response.status).toBe(200);

      const slotUpdateCalls = (mockUpdateItem.mock.calls as any[][]).filter(
        (call) => call[1] === 'monday|09:00',
      );
      expect(slotUpdateCalls).toHaveLength(0);
    });

    it('should reset doc.users to an empty array when the field is not an array', async () => {
      mockGetItem.mockImplementation(async (_container: any, id: string) => {
        if (id === 'user-123') return { ...sampleUserRecord };
        return {
          id: 'monday|09:00',
          dayOfWeek: 'monday',
          capacity: 7,
          users: null,
          totalUsers: 0,
        };
      });

      const req = makeRequest({
        params: { userId: 'user-123' },
        body: { defaultSchedule: [{ day: 'monday', time: '09:00' }] },
      });

      const response = await handler(req, ctx);
      expect(response.status).toBe(200);

      const slotAddCall = (mockUpdateItem.mock.calls as any[][]).find(
        (call) => call[1] === 'monday|09:00',
      );
      expect(slotAddCall).toBeTruthy();
    });

    it('should return 500 when a non-404 error occurs while ensuring user is in new slot', async () => {
      mockGetItem.mockImplementation(async (_container: any, id: string) => {
        if (id === 'user-123') return { ...sampleUserRecord };
        throw new Error('Cosmos timeout');
      });

      const req = makeRequest({
        params: { userId: 'user-123' },
        body: { defaultSchedule: [{ day: 'monday', time: '09:00' }] },
      });

      const response = await handler(req, ctx);
      expect(response.status).toBe(500);
    });

    it('should return 400 when a schedule entry is a non-object value (e.g. null)', async () => {
      const req = makeRequest({
        params: { userId: 'user-123' },
        body: { defaultSchedule: [null] },
      });

      const response = await handler(req, ctx);
      expect(response.status).toBe(400);
      expect(parseBody(response).error).toContain('día válido');
    });
  });
});
