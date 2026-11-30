import { getHandler } from '@azure/functions';
import { makeContext, makeRequest, mockAdminUser, parseBody } from './helpers';

jest.mock('../shared/authMiddleware', () => ({
  requireAuth: jest.fn(),
}));

jest.mock('../shared/cosmosDbService', () => ({
  CosmosDBService: {
    getNotificationsContainer: jest.fn(() => ({})),
    executeQuery: jest.fn(),
  },
}));

import { requireAuth } from '../shared/authMiddleware';
import { CosmosDBService } from '../shared/cosmosDbService';
import '../functions/getNotifications/index';

const mockRequireAuth = requireAuth as jest.Mock;
const mockExecuteQuery = CosmosDBService.executeQuery as jest.Mock;

describe('getNotifications endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('GetNotifications');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockAdminUser));
    mockExecuteQuery.mockResolvedValue([
      {
        id: 'n-1',
        date: '2026-04-23',
        message: 'Entrenamiento movido a 09:00',
        createdAt: '2026-04-23T10:00:00.000Z',
        type: 'update',
        createdBy: 'admin-456',
      },
    ]);
  });

  it('returns 200 with notifications for a valid date', async () => {
    const response = await handler(makeRequest({ params: { date: '2026-04-23' } }), ctx);

    expect(response.status).toBe(200);
    const body = parseBody(response);
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.data[0]).toEqual(expect.objectContaining({
      id: 'n-1',
      date: '2026-04-23',
      type: 'update',
    }));
  });

  it('queries cosmos by partition key date', async () => {
    await handler(makeRequest({ params: { date: '2026-04-23' } }), ctx);

    expect(mockExecuteQuery).toHaveBeenCalledWith(
      expect.anything(),
      'SELECT c.id, c.date, c.message, c.createdAt, c.type, c.createdBy FROM c WHERE c.date = @date ORDER BY c.createdAt DESC',
      [{ name: '@date', value: '2026-04-23' }]
    );
  });

  it('returns 401 when not authenticated', async () => {
    mockRequireAuth.mockResolvedValueOnce({
      status: 401,
      headers: {},
      body: JSON.stringify({ error: 'Autenticación requerida' }),
    });

    const response = await handler(makeRequest({ params: { date: '2026-04-23' } }), ctx);
    expect(response.status).toBe(401);
  });

  it('returns 400 when date param is missing', async () => {
    const response = await handler(makeRequest({ params: {} }), ctx);

    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('La fecha es obligatoria');
  });

  it('returns 400 when date format is invalid', async () => {
    const response = await handler(makeRequest({ params: { date: '23-04-2026' } }), ctx);

    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('La fecha debe tener el formato YYYY-MM-DD');
  });

  it('returns 500 when cosmos query fails', async () => {
    mockExecuteQuery.mockRejectedValueOnce(new Error('DB error'));

    const response = await handler(makeRequest({ params: { date: '2026-04-23' } }), ctx);

    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('Error al obtener las notificaciones');
  });
});
