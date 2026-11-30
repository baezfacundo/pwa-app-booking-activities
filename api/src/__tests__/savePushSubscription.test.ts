import { getHandler } from '@azure/functions';
import { makeContext, makeRequest, mockMemberUser, parseBody } from './helpers';

jest.mock('../shared/authMiddleware', () => ({
  requireAuth: jest.fn(),
}));

jest.mock('../shared/cosmosDbService', () => ({
  CosmosDBService: {
    getPushSubscriptionsContainer: jest.fn(() => ({
      items: {
        upsert: jest.fn(async () => ({})),
      },
    })),
  },
}));

import { requireAuth } from '../shared/authMiddleware';
import { CosmosDBService } from '../shared/cosmosDbService';
import '../functions/savePushSubscription/index';

const mockRequireAuth = requireAuth as jest.Mock;
const mockGetContainer = CosmosDBService.getPushSubscriptionsContainer as jest.Mock;

describe('savePushSubscription endpoint', () => {
  let handler: Function;
  let ctx: any;
  let mockContainer: any;

  beforeAll(() => {
    handler = getHandler('SavePushSubscription');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockMemberUser));

    mockContainer = {
      items: {
        upsert: jest.fn(async () => ({})),
      },
    };
    mockGetContainer.mockReturnValue(mockContainer);
  });

  const validBody = {
    endpoint: 'https://push.example.com/sub/123',
    keys: { p256dh: 'aabbcc', auth: 'ddeeff' },
  };

  it('saves a new subscription and returns 201', async () => {
    const response = await handler(makeRequest({ body: validBody }), ctx);
    expect(response.status).toBe(201);
    const body = parseBody(response);
    expect(body.data).toHaveProperty('id');
    expect(mockContainer.items.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        endpoint: validBody.endpoint,
        keys: validBody.keys,
      }),
    );
  });

  it('upserts so duplicate subscriptions are overwritten without error', async () => {
    await handler(makeRequest({ body: validBody }), ctx);
    await handler(makeRequest({ body: validBody }), ctx);
    expect(mockContainer.items.upsert).toHaveBeenCalledTimes(2);
  });

  it('returns 400 when endpoint is missing', async () => {
    const response = await handler(makeRequest({ body: { keys: validBody.keys } }), ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('El endpoint es obligatorio');
  });

  it('returns 400 when keys are missing', async () => {
    const response = await handler(makeRequest({ body: { endpoint: validBody.endpoint } }), ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('keys.p256dh y keys.auth son obligatorios');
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
    const response = await handler(makeRequest({ body: validBody }), ctx);
    expect(response.status).toBe(401);
  });

  it('returns 500 when database throws', async () => {
    mockContainer.items.upsert.mockRejectedValueOnce(new Error('DB error'));
    const response = await handler(makeRequest({ body: validBody }), ctx);
    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('Error al guardar la suscripción push');
  });
});
