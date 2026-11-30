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
    getItem: jest.fn(),
    executeQuery: jest.fn(),
  },
}));

import { requireAuth } from '../shared/authMiddleware';
import { CosmosDBService } from '../shared/cosmosDbService';
import '../functions/getUpcomingBookings/index';

const mockRequireAuth = requireAuth as jest.Mock;
const mockGetItem = CosmosDBService.getItem as jest.Mock;
const mockExecuteQuery = CosmosDBService.executeQuery as jest.Mock;

describe('getUpcomingBookings endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('GetUpcomingBookings');
  });

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-03-30T08:00:00.000Z'));
    ctx = makeContext();
    jest.clearAllMocks();

    mockRequireAuth.mockImplementation((req, _ctx, innerHandler) => innerHandler(req, _ctx, mockMemberUser));
    mockGetItem.mockResolvedValue({
      ...sampleUserRecord,
      defaultSchedule: [
        { day: 'Monday', time: '09:00' },
        { day: 'Wednesday', time: '18:30' },
      ],
    });
    mockExecuteQuery
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('should return upcoming default bookings within the next 7 days', async () => {
    const req = makeRequest();

    const response = await handler(req, ctx);

    expect(response.status).toBe(200);
    expect(mockGetItem).toHaveBeenCalledWith(
      expect.anything(),
      'user-123',
      'user-123'
    );
    expect(mockExecuteQuery).toHaveBeenNthCalledWith(
      1,
      expect.anything(),
      expect.stringContaining('SUBSTRING(c.fromSlot, 0, 10) >= @start_date'),
      expect.arrayContaining([
        { name: '@user_id', value: 'user-123' },
        { name: '@start_date', value: '2026-03-30' },
        { name: '@end_date', value: '2026-04-05' },
      ])
    );
    expect(mockExecuteQuery).toHaveBeenNthCalledWith(
      2,
      expect.anything(),
      expect.stringContaining('c.timeSlots'),
      expect.arrayContaining([
        { name: '@start_date', value: '2026-03-30' },
        { name: '@end_date', value: '2026-04-05' },
        { name: '@exception_type', value: 'cancel' },
      ])
    );

    expect(parseBody(response).data).toEqual([
      {
        date: '2026-03-30',
        slotKey: '2026-03-30|09:00',
        time: '09:00',
        movementType: 'enroll',
      },
      {
        date: '2026-04-01',
        slotKey: '2026-04-01|18:30',
        time: '18:30',
        movementType: 'enroll',
      },
    ]);
  });

  it('should merge matching and standalone user movements into the response', async () => {
    mockGetItem.mockResolvedValue({
      ...sampleUserRecord,
      defaultSchedule: [
        { day: 'Monday', time: '09:00' },
        { day: 'Wednesday', time: '18:30' },
      ],
    });
    mockExecuteQuery
      .mockReset()
      .mockResolvedValueOnce([
        {
          userId: 'user-123',
          movementType: 'cancel',
          fromSlot: '2026-04-01|18:30',
          createdAt: '2026-03-30T08:05:00.000Z',
        },
        {
          userId: 'user-123',
          movementType: 'enroll',
          fromSlot: '2026-04-03|07:00',
          createdAt: '2026-03-30T08:10:00.000Z',
        },
      ])
      .mockResolvedValueOnce([]);

    const response = await handler(makeRequest(), ctx);

    expect(response.status).toBe(200);
    expect(parseBody(response).data).toEqual([
      {
        date: '2026-03-30',
        slotKey: '2026-03-30|09:00',
        time: '09:00',
        movementType: 'enroll',
      },
      {
        date: '2026-04-01',
        slotKey: '2026-04-01|18:30',
        time: '18:30',
        movementType: 'cancel',
      },
      {
        date: '2026-04-03',
        slotKey: '2026-04-03|07:00',
        time: '07:00',
        movementType: 'enroll',
      },
    ]);
  });

  it('should return cancel movement type as-is in the response', async () => {
    mockExecuteQuery
      .mockReset()
      .mockResolvedValueOnce([
        {
          userId: 'user-123',
          movementType: 'cancel',
          fromSlot: '2026-04-06|09:00',
          createdAt: '2026-03-30T08:05:00.000Z',
        },
      ])
      .mockResolvedValueOnce([]);

    const response = await handler(makeRequest({ query: { fromDate: '2026-04-06' } }), ctx);

    expect(response.status).toBe(200);
    expect(parseBody(response).data).toEqual([
      {
        date: '2026-04-06',
        slotKey: '2026-04-06|09:00',
        time: '09:00',
        movementType: 'cancel',
      },
      {
        date: '2026-04-08',
        slotKey: '2026-04-08|18:30',
        time: '18:30',
        movementType: 'enroll',
      },
    ]);
  });

  it('should exclude passed slots today without carrying defaults into the following week', async () => {
    mockGetItem.mockResolvedValue({
      ...sampleUserRecord,
      defaultSchedule: [
        { day: 'Monday', time: '07:00' },
        { day: 'Wednesday', time: '18:30' },
      ],
    });
    mockExecuteQuery
      .mockReset()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const response = await handler(makeRequest(), ctx);

    expect(response.status).toBe(200);
    expect(parseBody(response).data).toEqual([
      {
        date: '2026-04-01',
        slotKey: '2026-04-01|18:30',
        time: '18:30',
        movementType: 'enroll',
      },
    ]);
  });

  it('should include cancelled exception dates with cancelled status', async () => {
    mockGetItem.mockResolvedValue({
      ...sampleUserRecord,
      defaultSchedule: [
        { day: 'Monday', time: '09:00' },
        { day: 'Wednesday', time: '18:30' },
      ],
    });
    mockExecuteQuery
      .mockReset()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          date: '2026-04-01',
          exceptionType: 'cancel',
        },
      ]);

    const response = await handler(makeRequest(), ctx);

    expect(response.status).toBe(200);
    expect(parseBody(response).data).toEqual([
      {
        date: '2026-03-30',
        slotKey: '2026-03-30|09:00',
        time: '09:00',
        movementType: 'enroll',
      },
      {
        date: '2026-04-01',
        slotKey: '2026-04-01|18:30',
        time: '18:30',
        movementType: 'cancel',
      },
    ]);
  });

  it('should override user movements with cancelled status on a cancelled exception date', async () => {
    mockExecuteQuery
      .mockReset()
      .mockResolvedValueOnce([
        {
          userId: 'user-123',
          movementType: 'enroll',
          fromSlot: '2026-04-03|07:00',
          createdAt: '2026-03-30T08:10:00.000Z',
        },
      ])
      .mockResolvedValueOnce([
        {
          date: '2026-04-03',
          exceptionType: 'cancel',
        },
      ]);

    const response = await handler(makeRequest(), ctx);

    expect(response.status).toBe(200);
    expect(parseBody(response).data).toEqual([
      {
        date: '2026-03-30',
        slotKey: '2026-03-30|09:00',
        time: '09:00',
        movementType: 'enroll',
      },
      {
        date: '2026-04-01',
        slotKey: '2026-04-01|18:30',
        time: '18:30',
        movementType: 'enroll',
      },
      {
        date: '2026-04-03',
        slotKey: '2026-04-03|07:00',
        time: '07:00',
        movementType: 'cancel',
      },
    ]);
  });

  it('should return 401 when not authenticated', async () => {
    mockRequireAuth.mockResolvedValueOnce({
      status: 401,
      headers: {},
      body: JSON.stringify({ error: 'Autenticación requerida' }),
    });

    const response = await handler(makeRequest(), ctx);
    expect(response.status).toBe(401);
  });

  it('should return 400 when fromDate is invalid', async () => {
    const response = await handler(makeRequest({ query: { fromDate: '30-03-2026' } }), ctx);

    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('fromDate debe tener el formato YYYY-MM-DD');
  });

  it('should return 404 when the user does not exist', async () => {
    mockGetItem.mockRejectedValueOnce(new Error('Not found'));

    const response = await handler(makeRequest(), ctx);

    expect(response.status).toBe(404);
    expect(parseBody(response).error).toBe('Usuario no encontrado');
  });

  it('should cancel only matching slots when a cancel exception specifies timeSlots', async () => {
    mockGetItem.mockResolvedValue({
      ...sampleUserRecord,
      defaultSchedule: [
        { day: 'Monday', time: '09:00' },
        { day: 'Monday', time: '14:00' },
        { day: 'Wednesday', time: '18:30' },
      ],
    });
    mockExecuteQuery
      .mockReset()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          date: '2026-03-30',
          exceptionType: 'cancel',
          timeSlots: ['09:00'],
        },
      ]);

    const response = await handler(makeRequest(), ctx);

    expect(response.status).toBe(200);
    expect(parseBody(response).data).toEqual([
      {
        date: '2026-03-30',
        slotKey: '2026-03-30|09:00',
        time: '09:00',
        movementType: 'cancel',
      },
      {
        date: '2026-03-30',
        slotKey: '2026-03-30|14:00',
        time: '14:00',
        movementType: 'enroll',
      },
      {
        date: '2026-04-01',
        slotKey: '2026-04-01|18:30',
        time: '18:30',
        movementType: 'enroll',
      },
    ]);
  });

  it('should not cancel slots when a cancel exception timeSlots does not match any scheduled slot', async () => {
    mockExecuteQuery
      .mockReset()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          date: '2026-03-30',
          exceptionType: 'cancel',
          timeSlots: ['14:00'],
        },
      ]);

    const response = await handler(makeRequest(), ctx);

    expect(response.status).toBe(200);
    expect(parseBody(response).data).toEqual([
      {
        date: '2026-03-30',
        slotKey: '2026-03-30|09:00',
        time: '09:00',
        movementType: 'enroll',
      },
      {
        date: '2026-04-01',
        slotKey: '2026-04-01|18:30',
        time: '18:30',
        movementType: 'enroll',
      },
    ]);
  });

  it('should override user movements with cancel status when a partial-day exception matches the slot', async () => {
    mockExecuteQuery
      .mockReset()
      .mockResolvedValueOnce([
        {
          userId: 'user-123',
          movementType: 'enroll',
          fromSlot: '2026-04-01|18:30',
          createdAt: '2026-03-30T08:10:00.000Z',
        },
      ])
      .mockResolvedValueOnce([
        {
          date: '2026-04-01',
          exceptionType: 'cancel',
          timeSlots: ['18:30'],
        },
      ]);

    const response = await handler(makeRequest(), ctx);

    expect(response.status).toBe(200);
    expect(parseBody(response).data).toEqual([
      {
        date: '2026-03-30',
        slotKey: '2026-03-30|09:00',
        time: '09:00',
        movementType: 'enroll',
      },
      {
        date: '2026-04-01',
        slotKey: '2026-04-01|18:30',
        time: '18:30',
        movementType: 'cancel',
      },
    ]);
  });

  it('should return 500 when the database throws', async () => {
    mockGetItem.mockRejectedValueOnce(new Error('DB error'));

    const response = await handler(makeRequest(), ctx);

    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('Error al obtener las próximas reservas');
  });
});