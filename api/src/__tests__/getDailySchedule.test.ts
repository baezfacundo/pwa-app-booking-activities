import { getHandler } from '@azure/functions';
import { makeRequest, makeContext, parseBody, mockMemberUser } from './helpers';

jest.mock('../shared/authMiddleware', () => ({
  requireAuth: jest.fn(),
}));

jest.mock('../shared/cosmosDbService', () => ({
  CosmosDBService: {
    getDailySchedulesContainer: jest.fn(() => ({})),
    executeQuery: jest.fn(),
  },
}));

jest.mock('../functions/getDailySchedule/index', () => ({}), { virtual: true });

import { requireAuth } from '../shared/authMiddleware';
import { CosmosDBService } from '../shared/cosmosDbService';
import '../functions/getDailySchedule/index';

const mockRequireAuth = requireAuth as jest.Mock;
const mockExecuteQuery = CosmosDBService.executeQuery as jest.Mock;

const sampleDailySchedule = {
  id: '2026-06-16',
  date: '2026-06-16',
  dayOfWeek: 'tuesday',
  slots: {
    '09:00': {
      status: 'active',
      capacity: 7,
      users: [
        {
          userId: 'user_123',
          displayName: 'Facu Baez',
          avatarUrl: 'https://example.com/avatar.jpg',
          enrollType: 'default',
          enrolled: true,
        },
      ],
      totalUsers: 1,
    },
  },
  updatedAt: '2026-06-10T12:02:00Z',
};

describe.skip('getDailySchedule endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('GetDailySchedule');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockMemberUser));
    mockExecuteQuery.mockResolvedValue([sampleDailySchedule]);
  });

  it('should return 200 with daily schedules when dayOfWeek is valid', async () => {
    const req = makeRequest({
      params: { dayOfWeek: 'tuesday' },
    });

    const response = await handler(req, ctx);

    expect(response.status).toBe(200);
    expect(mockExecuteQuery).toHaveBeenCalledWith(
      expect.anything(),
      'SELECT * FROM c WHERE c.dayOfWeek = @dayOfWeek',
      [{ name: '@dayOfWeek', value: 'tuesday' }],
    );
    expect(parseBody(response).data[0].date).toBe('2026-06-16');
  });

  it('should return 401 when not authenticated', async () => {
    mockRequireAuth.mockResolvedValueOnce({
      status: 401,
      headers: {},
      body: JSON.stringify({ error: 'Autenticación requerida' }),
    });

    const req = makeRequest({ params: { dayOfWeek: 'tuesday' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(401);
  });

  it('should return 400 when dayOfWeek param is missing', async () => {
    const req = makeRequest({ params: {} });

    const response = await handler(req, ctx);

    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('dayOfWeek is required');
  });

  it('should return 400 when dayOfWeek is invalid', async () => {
    const req = makeRequest({ params: { dayOfWeek: 'funday' } });

    const response = await handler(req, ctx);

    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('dayOfWeek must be one of monday, tuesday, wednesday, thursday, friday, saturday, sunday');
  });

  it('should return 404 when daily schedule is not found', async () => {
    mockExecuteQuery.mockResolvedValueOnce([]);

    const req = makeRequest({ params: { dayOfWeek: 'tuesday' } });

    const response = await handler(req, ctx);

    expect(response.status).toBe(404);
    expect(parseBody(response).error).toBe('Daily schedule not found');
  });

  it('should return 500 when database throws an unexpected error', async () => {
    mockExecuteQuery.mockRejectedValueOnce(new Error('DB error'));

    const req = makeRequest({ params: { dayOfWeek: 'tuesday' } });

    const response = await handler(req, ctx);

    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('Failed to retrieve daily schedule');
  });
});
