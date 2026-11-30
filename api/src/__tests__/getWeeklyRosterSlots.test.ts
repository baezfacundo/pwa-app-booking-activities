import { getHandler } from '@azure/functions';
import { makeContext, makeRequest, mockMemberUser, parseBody } from './helpers';

jest.mock('../shared/authMiddleware', () => ({
  requireAuth: jest.fn(),
}));

jest.mock('../shared/cosmosDbService', () => ({
  CosmosDBService: {
    getWeeklyRosterContainer: jest.fn(() => ({})),
    executeQuery: jest.fn(),
  },
}));

import { requireAuth } from '../shared/authMiddleware';
import { CosmosDBService } from '../shared/cosmosDbService';
import '../functions/getWeeklyRosterSlots/index';

const mockRequireAuth = requireAuth as jest.Mock;
const mockExecuteQuery = CosmosDBService.executeQuery as jest.Mock;

describe('getWeeklyRosterSlots endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('GetWeeklyRosterSlots');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    mockRequireAuth.mockImplementation((req, _ctx, innerHandler) => innerHandler(req, _ctx, mockMemberUser));
  });

  it('returns parsed weekly roster slot data', async () => {
    mockExecuteQuery.mockResolvedValueOnce([
      { id: 'monday|09:00', capacity: 8, totalUsers: 3 },
      { id: 'tuesday|18:30', totalUsers: 2 },
    ]);

    const response = await handler(makeRequest(), ctx);

    expect(response.status).toBe(200);
    expect(mockExecuteQuery).toHaveBeenCalledWith(
      expect.anything(),
      expect.stringContaining("CONTAINS(c.id, '|')"),
    );
    expect(parseBody(response).data).toEqual([
      { day: 'monday', time: '09:00', capacity: 8, totalUsers: 3 },
      { day: 'tuesday', time: '18:30', capacity: 0, totalUsers: 2 },
    ]);
  });

  it('returns 401 when not authenticated', async () => {
    mockRequireAuth.mockResolvedValueOnce({
      status: 401,
      headers: {},
      body: JSON.stringify({ error: 'Autenticación requerida' }),
    });

    const response = await handler(makeRequest(), ctx);

    expect(response.status).toBe(401);
  });

  it('returns 500 when query fails', async () => {
    mockExecuteQuery.mockRejectedValueOnce(new Error('DB failure'));

    const response = await handler(makeRequest(), ctx);

    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('Error al obtener los horarios del roster semanal');
  });

  it('filters by day and returns enrolled users when day query param is provided', async () => {
    mockExecuteQuery.mockResolvedValueOnce([
      {
        id: 'monday|09:00',
        capacity: 10,
        totalUsers: 2,
        users: [
          { userId: 'u1', firstName: 'Alice', lastName: 'Smith', avatarUrl: 'https://example.com/alice.png' },
          { userId: 'u2', firstName: 'Bob', lastName: '' },
        ],
      },
    ]);

    const response = await handler(makeRequest({ query: { day: 'monday' } }), ctx);

    expect(response.status).toBe(200);
    expect(mockExecuteQuery).toHaveBeenCalledWith(
      expect.anything(),
      expect.stringContaining('STARTSWITH(c.id, @prefix)'),
      [{ name: '@prefix', value: 'monday|' }],
    );
    expect(parseBody(response).data).toEqual([
      {
        day: 'monday',
        time: '09:00',
        capacity: 10,
        totalUsers: 2,
        enrolled: [
          { id: 'u1', name: 'Alice Smith', avatar: 'https://example.com/alice.png' },
          { id: 'u2', name: 'Bob' },
        ],
      },
    ]);
  });

  it('falls back to userId when firstName and lastName are missing', async () => {
    mockExecuteQuery.mockResolvedValueOnce([
      {
        id: 'monday|09:00',
        capacity: 10,
        totalUsers: 1,
        users: [{ userId: 'u1', avatarUrl: 'https://example.com/u1.png' }],
      },
    ]);

    const response = await handler(makeRequest({ query: { day: 'monday' } }), ctx);

    expect(response.status).toBe(200);
    expect(parseBody(response).data).toEqual([
      {
        day: 'monday',
        time: '09:00',
        capacity: 10,
        totalUsers: 1,
        enrolled: [{ id: 'u1', name: 'u1', avatar: 'https://example.com/u1.png' }],
      },
    ]);
  });

  it('returns 400 when an invalid day query param is provided', async () => {
    const response = await handler(makeRequest({ query: { day: 'bad' } }), ctx);

    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('Parámetro de día inválido');
    expect(mockExecuteQuery).not.toHaveBeenCalled();
  });
});
