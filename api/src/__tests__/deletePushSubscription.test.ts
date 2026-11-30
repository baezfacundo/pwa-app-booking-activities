import { getHandler } from '@azure/functions';
import { makeContext, makeRequest, mockMemberUser, parseBody } from './helpers';

jest.mock('../shared/authMiddleware', () => ({
  requireAuth: jest.fn(),
}));

jest.mock('../shared/cosmosDbService', () => ({
  CosmosDBService: {
    getPushSubscriptionsContainer: jest.fn(() => ({
      item: jest.fn(() => ({
        delete: jest.fn(async () => ({})),
      })),
    })),
  },
}));

import { requireAuth } from '../shared/authMiddleware';
import { CosmosDBService } from '../shared/cosmosDbService';
import '../functions/deletePushSubscription/index';

const mockRequireAuth = requireAuth as jest.Mock;
const mockGetContainer = CosmosDBService.getPushSubscriptionsContainer as jest.Mock;

describe('deletePushSubscription endpoint', () => {
  let handler: Function;
  let ctx: any;
  let mockContainer: any;

  beforeAll(() => {
    handler = getHandler('DeletePushSubscription');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockMemberUser));

    mockContainer = {
      item: jest.fn(() => ({
        delete: jest.fn(async () => ({})),
      })),
    };
    mockGetContainer.mockReturnValue(mockContainer);
  });

  const endpoint = 'https://push.example.com/sub/123';

  it('deletes an existing subscription and returns 200', async () => {
    const mockDelete = jest.fn(async () => ({}));
    mockContainer.item.mockReturnValue({ delete: mockDelete });

    const response = await handler(makeRequest({ body: { endpoint } }), ctx);
    expect(response.status).toBe(200);
    const body = parseBody(response);
    expect(body.data.deleted).toBe(true);
    expect(mockDelete).toHaveBeenCalled();
  });

  it('returns deleted:false when subscription does not exist (404)', async () => {
    const notFoundError = { statusCode: 404 };
    mockContainer.item.mockReturnValue({ delete: jest.fn().mockRejectedValueOnce(notFoundError) });

    const response = await handler(makeRequest({ body: { endpoint } }), ctx);
    expect(response.status).toBe(200);
    expect(parseBody(response).data.deleted).toBe(false);
  });

  it('returns 400 when endpoint is missing', async () => {
    const response = await handler(makeRequest({ body: {} }), ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('El endpoint es obligatorio');
  });

  it('returns 400 for invalid JSON', async () => {
    const req = {
      headers: { get: () => null },
      params: {},
      query: { get: () => null },
      json: async () => { throw new SyntaxError('Bad JSON'); },
    };
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('Formato JSON inválido');
  });

  it('returns 401 when not authenticated', async () => {
    mockRequireAuth.mockResolvedValueOnce({
      status: 401,
      headers: {},
      body: JSON.stringify({ error: 'Autenticación requerida' }),
    });
    const response = await handler(makeRequest({ body: { endpoint } }), ctx);
    expect(response.status).toBe(401);
  });

  it('returns 500 when database throws a non-404 error', async () => {
    mockContainer.item.mockReturnValue({ delete: jest.fn().mockRejectedValueOnce(new Error('DB error')) });
    const response = await handler(makeRequest({ body: { endpoint } }), ctx);
    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('Error al eliminar la suscripción push');
  });
});
