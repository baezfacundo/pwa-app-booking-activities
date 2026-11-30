import { getHandler } from '@azure/functions';
import { makeContext, makeRequest, mockAdminUser, parseBody } from './helpers';

jest.mock('../shared/authMiddleware', () => ({
  requireAuth: jest.fn(),
}));

jest.mock('../shared/cosmosDbService', () => ({
  CosmosDBService: {
    getNotificationsContainer: jest.fn(() => ({})),
    getPushSubscriptionsContainer: jest.fn(() => ({})),
    createItem: jest.fn(),
    executeQuery: jest.fn(async () => []),
  },
}));

jest.mock('../shared/webPushService', () => ({
  initWebPush: jest.fn(),
  webpush: {
    sendNotification: jest.fn(async () => ({})),
  },
}));

jest.mock('uuid', () => ({
  v4: jest.fn().mockReturnValue('notification-uuid-1234'),
}));

import { requireAuth } from '../shared/authMiddleware';
import { CosmosDBService } from '../shared/cosmosDbService';
import { webpush } from '../shared/webPushService';
import '../functions/createNotification/index';

const mockRequireAuth = requireAuth as jest.Mock;
const mockCreateItem = CosmosDBService.createItem as jest.Mock;
const mockExecuteQuery = CosmosDBService.executeQuery as jest.Mock;
const mockSendNotification = (webpush as any).sendNotification as jest.Mock;

describe('createNotification endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('CreateNotification');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockAdminUser));
    mockCreateItem.mockImplementation(async (_container, item) => item);
  });

  it('creates a notification successfully', async () => {
    const response = await handler(makeRequest({
      body: {
        date: '2026-04-23',
        message: 'Se habilito un nuevo cupo de entrenamiento',
        type: 'announcement',
      },
    }), ctx);

    expect(response.status).toBe(201);
    const body = parseBody(response);
    expect(body.data).toEqual(expect.objectContaining({
      id: 'notification-uuid-1234',
      date: '2026-04-23',
      message: 'Se habilito un nuevo cupo de entrenamiento',
      type: 'announcement',
      createdBy: 'admin-456',
    }));
  });

  it('stores createdBy from authenticated user', async () => {
    await handler(makeRequest({
      body: {
        date: '2026-04-23',
        message: 'Nueva notificacion',
        type: 'cancel',
      },
    }), ctx);

    expect(mockCreateItem).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        createdBy: 'admin-456',
      })
    );
  });

  it('returns 401 when not authenticated', async () => {
    mockRequireAuth.mockResolvedValueOnce({
      status: 401,
      headers: {},
      body: JSON.stringify({ error: 'Autenticación requerida' }),
    });

    const response = await handler(makeRequest({ body: {} }), ctx);
    expect(response.status).toBe(401);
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

  it('returns 400 when date is invalid', async () => {
    const response = await handler(makeRequest({
      body: {
        date: '23-04-2026',
        message: 'Nueva notificacion',
        type: 'announcement',
      },
    }), ctx);

    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('La fecha debe tener el formato YYYY-MM-DD');
  });

  it('returns 400 when message is empty', async () => {
    const response = await handler(makeRequest({
      body: {
        date: '2026-04-23',
        message: '   ',
        type: 'announcement',
      },
    }), ctx);

    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('El mensaje es obligatorio');
  });

  it('returns 400 when type is invalid', async () => {
    const response = await handler(makeRequest({
      body: {
        date: '2026-04-23',
        message: 'Nueva notificacion',
        type: 'unknown',
      },
    }), ctx);

    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('El tipo debe ser uno de: announcement, cancel, extra-class');
  });

  it('returns 500 when database throws', async () => {
    mockCreateItem.mockRejectedValueOnce(new Error('DB error'));

    const response = await handler(makeRequest({
      body: {
        date: '2026-04-23',
        message: 'Nueva notificacion',
        type: 'extra-class',
      },
    }), ctx);

    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('Error al crear la notificación');
  });

  it('dispatches push notifications to each subscriber', async () => {
    const subscriptions = [
      { endpoint: 'https://push.example.com/sub/1', keys: { p256dh: 'abc', auth: 'def' } },
      { endpoint: 'https://push.example.com/sub/2', keys: { p256dh: 'ghi', auth: 'jkl' } },
    ];
    mockExecuteQuery.mockResolvedValueOnce(subscriptions);

    await handler(makeRequest({
      body: {
        date: '2026-04-23',
        message: 'Clase extra hoy',
        type: 'extra-class',
      },
    }), ctx);

    expect(mockSendNotification).toHaveBeenCalledTimes(2);
    expect(mockSendNotification).toHaveBeenCalledWith(
      { endpoint: subscriptions[0].endpoint, keys: subscriptions[0].keys },
      expect.stringContaining('"type":"extra-class"'),
    );
    expect(mockSendNotification).toHaveBeenCalledWith(
      { endpoint: subscriptions[1].endpoint, keys: subscriptions[1].keys },
      expect.stringContaining('"body":"Clase extra hoy"'),
    );
  });

  it('does not call sendNotification when there are no subscribers', async () => {
    mockExecuteQuery.mockResolvedValueOnce([]);

    await handler(makeRequest({
      body: {
        date: '2026-04-23',
        message: 'Anuncio',
        type: 'announcement',
      },
    }), ctx);

    expect(mockSendNotification).not.toHaveBeenCalled();
  });
});
