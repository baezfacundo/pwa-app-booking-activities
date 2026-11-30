import { getHandler } from '@azure/functions';
import { makeRequest, makeContext, parseBody, mockMemberUser, sampleUserRecord } from './helpers';

jest.mock('../shared/authMiddleware', () => ({
  requireAuth: jest.fn(),
}));

jest.mock('../shared/cosmosDbService', () => ({
  CosmosDBService: {
    getUsersContainer: jest.fn(() => ({})),
    getUserMovementsContainer: jest.fn(() => ({})),
    getExceptionsContainer: jest.fn(() => ({})),
    executeQuery: jest.fn(),
  },
}));

import { requireAuth } from '../shared/authMiddleware';
import { CosmosDBService } from '../shared/cosmosDbService';
import '../functions/getUserBookings/index';

const mockRequireAuth = requireAuth as jest.Mock;
const mockExecuteQuery = CosmosDBService.executeQuery as jest.Mock;

function getNextMondayIso(): string {
  const today = new Date();
  const nextDate = new Date(today);
  let daysUntil = 1 - today.getDay();

  if (daysUntil <= 0) {
    daysUntil += 7;
  }

  nextDate.setDate(today.getDate() + daysUntil);

  const year = nextDate.getFullYear();
  const month = String(nextDate.getMonth() + 1).padStart(2, '0');
  const day = String(nextDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Returns next month in YYYY-MM format (always in the future). */
function getNextMonthIso(): string {
  const today = new Date();
  const year = today.getMonth() === 11 ? today.getFullYear() + 1 : today.getFullYear();
  const month = String((today.getMonth() + 2 > 12 ? 1 : today.getMonth() + 2)).padStart(2, '0');
  return `${year}-${month}`;
}

describe('getUserBookings endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('GetUserBookings');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockMemberUser));
  });

  it('returns effective confirmed bookings from the user default schedule', async () => {
    const nextMonth = getNextMonthIso();
    mockExecuteQuery
      .mockResolvedValueOnce([{
        ...sampleUserRecord,
        defaultSchedule: [{ day: 'monday', time: '08:00' }],
      }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const response = await handler(makeRequest({ query: { month: nextMonth } }), ctx);

    expect(response.status).toBe(200);
    const body = parseBody(response);
    expect(body.data.length).toBeGreaterThanOrEqual(1);
    expect(body.data).toEqual(expect.arrayContaining([
      expect.objectContaining({
        day: 'Lunes',
        time: '08:00',
        status: 'confirmed',
      }),
    ]));
    expect(body.data.every((b: any) => b.time === '08:00')).toBe(true);
  });

  it('excludes cancelled default bookings and returns the cancel movement instead', async () => {
    const nextMonday = getNextMondayIso();

    mockExecuteQuery
      .mockResolvedValueOnce([{
        ...sampleUserRecord,
        defaultSchedule: [{ day: 'monday', time: '08:00' }],
      }])
      .mockResolvedValueOnce([
        {
          id: 'movement-1',
          userId: mockMemberUser.user_id,
          movementType: 'cancel',
          fromSlot: `${nextMonday}|08:00`,
          createdAt: '2026-03-27T00:00:00.000Z',
        },
      ])
      .mockResolvedValueOnce([]);

    const response = await handler(makeRequest(), ctx);

    expect(response.status).toBe(200);
    const body = parseBody(response);
    expect(body.data).toEqual(expect.arrayContaining([
      expect.objectContaining({
        id: 'movement-1',
        date: nextMonday,
        time: '08:00',
        status: 'cancelled',
      }),
    ]));
    expect(body.data.find((b: any) => b.date === nextMonday && b.time === '08:00' && b.status === 'confirmed')).toBeUndefined();
  });

  it('includes legacy cancel movements as cancelled bookings', async () => {
    const nextMonday = getNextMondayIso();

    mockExecuteQuery
      .mockResolvedValueOnce([{
        ...sampleUserRecord,
        defaultSchedule: [{ day: 'monday', time: '08:00' }],
      }])
      .mockResolvedValueOnce([
        {
          id: 'movement-legacy',
          userId: mockMemberUser.user_id,
          movementType: 'cancel',
          fromSlot: `${nextMonday}|08:00`,
          createdAt: '2026-03-27T00:00:00.000Z',
        },
      ])
      .mockResolvedValueOnce([]);

    const response = await handler(makeRequest(), ctx);

    expect(response.status).toBe(200);
    expect(parseBody(response).data).toEqual(expect.arrayContaining([
      expect.objectContaining({
        id: 'movement-legacy',
        date: nextMonday,
        time: '08:00',
        status: 'cancelled',
      }),
    ]));
  });

  it('includes cancelled exceptions that match the user schedule', async () => {
    const nextMonday = getNextMondayIso();

    mockExecuteQuery
      .mockResolvedValueOnce([{
        ...sampleUserRecord,
        defaultSchedule: [{ day: 'monday', time: '08:00' }],
      }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          id: 'exception-1',
          date: nextMonday,
          exceptionType: 'cancel',
          reason: 'Holiday',
        },
      ]);

    const response = await handler(makeRequest(), ctx);

    expect(response.status).toBe(200);
    const body = parseBody(response);
    expect(body.data).toEqual(expect.arrayContaining([
      expect.objectContaining({
        id: 'exception-1:08:00',
        date: nextMonday,
        time: '08:00',
        status: 'cancelled',
      }),
    ]));
    expect(body.data.find((b: any) => b.date === nextMonday && b.time === '08:00' && b.status === 'confirmed')).toBeUndefined();
  });

  it('queries movements for the authenticated user in the requested month', async () => {
    mockExecuteQuery
      .mockResolvedValueOnce([{ ...sampleUserRecord, defaultSchedule: [] }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    await handler(makeRequest(), ctx);

    expect(mockExecuteQuery).toHaveBeenNthCalledWith(
      2,
      expect.anything(),
      expect.stringContaining('@user_id'),
      expect.arrayContaining([
        { name: '@user_id', value: mockMemberUser.user_id },
      ])
    );
  });

  it('includes enroll movement as confirmed booking alongside cancel movement on the same day', async () => {
    const nextMonday = getNextMondayIso();

    mockExecuteQuery
      .mockResolvedValueOnce([{
        ...sampleUserRecord,
        defaultSchedule: [{ day: 'monday', time: '09:00' }],
      }])
      .mockResolvedValueOnce([
        {
          id: 'cancel-movement-1',
          userId: mockMemberUser.user_id,
          movementType: 'cancel',
          fromSlot: `${nextMonday}|09:00`,
          createdAt: '2026-04-01T00:00:00.000Z',
        },
        {
          id: 'enroll-movement-1',
          userId: mockMemberUser.user_id,
          movementType: 'enroll',
          fromSlot: `${nextMonday}|10:00`,
          createdAt: '2026-04-01T00:00:00.000Z',
        },
      ])
      .mockResolvedValueOnce([]);

    const response = await handler(makeRequest(), ctx);

    expect(response.status).toBe(200);
    const body = parseBody(response);
    expect(body.data).toEqual(expect.arrayContaining([
      expect.objectContaining({
        id: 'cancel-movement-1',
        date: nextMonday,
        time: '09:00',
        status: 'cancelled',
      }),
      expect.objectContaining({
        id: 'enroll-movement-1',
        date: nextMonday,
        time: '10:00',
        status: 'confirmed',
      }),
    ]));
    // The cancelled slot must not also appear as confirmed
    expect(body.data.find((b: any) => b.date === nextMonday && b.time === '09:00' && b.status === 'confirmed')).toBeUndefined();
  });

  it('returns 401 when auth fails', async () => {
    mockRequireAuth.mockResolvedValueOnce({
      status: 401,
      headers: {},
      body: JSON.stringify({ error: 'Autenticación requerida' }),
    });

    const response = await handler(makeRequest(), ctx);
    expect(response.status).toBe(401);
  });

  it('returns 404 when the authenticated user is not found', async () => {
    mockExecuteQuery.mockResolvedValueOnce([]);

    const response = await handler(makeRequest(), ctx);
    expect(response.status).toBe(404);
    expect(parseBody(response).error).toBe('Usuario no encontrado');
  });

  it('returns 500 when the database throws', async () => {
    mockExecuteQuery.mockRejectedValueOnce(new Error('DB error'));

    const response = await handler(makeRequest(), ctx);
    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('Error al obtener las reservas del usuario');
  });

  it('uses the provided month query param when valid', async () => {
    mockExecuteQuery
      .mockResolvedValueOnce([{ ...sampleUserRecord, defaultSchedule: [] }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const response = await handler(makeRequest({ query: { month: '2026-03' } }), ctx);

    expect(response.status).toBe(200);
    expect(mockExecuteQuery).toHaveBeenNthCalledWith(
      2,
      expect.anything(),
      expect.anything(),
      expect.arrayContaining([{ name: '@month_prefix', value: '2026-03' }])
    );
  });

  it('falls back to current month when month query param is invalid format', async () => {
    mockExecuteQuery
      .mockResolvedValueOnce([{ ...sampleUserRecord, defaultSchedule: [] }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const response = await handler(makeRequest({ query: { month: 'not-a-month' } }), ctx);

    expect(response.status).toBe(200);
    // The month prefix should be the current month (YYYY-MM format)
    const today = new Date();
    const currentMonthPrefix = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    expect(mockExecuteQuery).toHaveBeenNthCalledWith(
      2,
      expect.anything(),
      expect.anything(),
      expect.arrayContaining([{ name: '@month_prefix', value: currentMonthPrefix }])
    );
  });

  it('skips schedule entries with non-string day values', async () => {
    mockExecuteQuery
      .mockResolvedValueOnce([{
        ...sampleUserRecord,
        defaultSchedule: [
          { day: 123, time: '08:00' },
          { day: 'monday', time: '08:00' },
        ],
      }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const response = await handler(makeRequest({ query: { month: '2026-03' } }), ctx);

    expect(response.status).toBe(200);
    const body = parseBody(response);
    // Only the valid 'monday' entry should produce bookings
    expect(body.data.every((b: any) => b.day === 'Lunes' && b.time === '08:00')).toBe(true);
  });

  it('skips schedule entries with empty time string', async () => {
    mockExecuteQuery
      .mockResolvedValueOnce([{
        ...sampleUserRecord,
        defaultSchedule: [{ day: 'monday', time: '' }],
      }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const response = await handler(makeRequest({ query: { month: '2026-03' } }), ctx);

    expect(response.status).toBe(200);
    expect(parseBody(response).data).toEqual([]);
  });

  it('returns empty bookings when defaultSchedule is not an array', async () => {
    mockExecuteQuery
      .mockResolvedValueOnce([{
        ...sampleUserRecord,
        defaultSchedule: 'invalid',
      }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const response = await handler(makeRequest({ query: { month: '2026-03' } }), ctx);

    expect(response.status).toBe(200);
    expect(parseBody(response).data).toEqual([]);
  });

  it('skips movements with malformed fromSlot (invalid date)', async () => {
    mockExecuteQuery
      .mockResolvedValueOnce([{ ...sampleUserRecord, defaultSchedule: [] }])
      .mockResolvedValueOnce([
        {
          id: 'bad-enroll',
          userId: mockMemberUser.user_id,
          movementType: 'enroll',
          fromSlot: 'not-a-date|08:00',
          createdAt: '2026-03-01T00:00:00.000Z',
        },
        {
          id: 'bad-cancel',
          userId: mockMemberUser.user_id,
          movementType: 'cancel',
          fromSlot: 'bad-date|09:00',
          createdAt: '2026-03-01T00:00:00.000Z',
        },
      ])
      .mockResolvedValueOnce([]);

    const response = await handler(makeRequest({ query: { month: '2026-03' } }), ctx);

    expect(response.status).toBe(200);
    expect(parseBody(response).data).toEqual([]);
  });

  it('ignores exceptions with non-cancel type', async () => {
    mockExecuteQuery
      .mockResolvedValueOnce([{
        ...sampleUserRecord,
        defaultSchedule: [{ day: 'monday', time: '08:00' }],
      }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          id: 'exception-open',
          date: '2026-03-03',
          exceptionType: 'open',
          reason: 'Extra class',
        },
      ]);

    const response = await handler(makeRequest({ query: { month: '2026-03' } }), ctx);

    expect(response.status).toBe(200);
    // The 'open' exception is ignored; only scheduled confirmed bookings appear
    expect(parseBody(response).data.every((b: any) => b.status !== 'cancelled')).toBe(true);
  });

  it('ignores exceptions with invalid date', async () => {
    mockExecuteQuery
      .mockResolvedValueOnce([{
        ...sampleUserRecord,
        defaultSchedule: [{ day: 'monday', time: '08:00' }],
      }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          id: 'exception-bad-date',
          date: 'not-a-date',
          exceptionType: 'cancel',
        },
      ]);

    const response = await handler(makeRequest({ query: { month: '2026-03' } }), ctx);

    expect(response.status).toBe(200);
    expect(parseBody(response).data.find((b: any) => b.id === 'exception-bad-date')).toBeUndefined();
  });

  it('ignores cancel exceptions for days not in the user schedule', async () => {
    mockExecuteQuery
      .mockResolvedValueOnce([{
        ...sampleUserRecord,
        defaultSchedule: [{ day: 'monday', time: '08:00' }],
      }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          id: 'exception-wednesday',
          date: '2026-03-04', // a Wednesday
          exceptionType: 'cancel',
        },
      ]);

    const response = await handler(makeRequest({ query: { month: '2026-03' } }), ctx);

    expect(response.status).toBe(200);
    expect(parseBody(response).data.find((b: any) => b.id === 'exception-wednesday')).toBeUndefined();
  });

  it('cancels only the specific time slots listed in an exception', async () => {
    mockExecuteQuery
      .mockResolvedValueOnce([{
        ...sampleUserRecord,
        defaultSchedule: [
          { day: 'monday', time: '08:00' },
          { day: 'monday', time: '10:00' },
        ],
      }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          id: 'exception-partial',
          date: '2026-03-02', // a Monday
          exceptionType: 'cancel',
          timeSlots: ['08:00', '', 42], // includes invalid entries to exercise normalizeTimeSlots
        },
      ]);

    const response = await handler(makeRequest({ query: { month: '2026-03' } }), ctx);

    expect(response.status).toBe(200);
    const body = parseBody(response);
    // 08:00 slot should be cancelled
    expect(body.data).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'exception-partial:08:00', date: '2026-03-02', time: '08:00', status: 'cancelled' }),
    ]));
    // 10:00 slot for the same day should still appear (not cancelled by the exception)
    expect(body.data).toEqual(expect.arrayContaining([
      expect.objectContaining({ date: '2026-03-02', time: '10:00' }),
    ]));
  });
});
