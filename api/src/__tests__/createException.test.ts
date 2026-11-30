import { getHandler } from '@azure/functions';
import { makeContext, makeRequest, mockAdminUser, mockMemberUser, parseBody } from './helpers';

jest.mock('../shared/authMiddleware', () => ({
  requireAuth: jest.fn(),
}));

jest.mock('../shared/cosmosDbService', () => ({
  CosmosDBService: {
    getExceptionsContainer: jest.fn(() => ({})),
    executeQuery: jest.fn(),
    createItem: jest.fn(),
  },
}));

jest.mock('uuid', () => ({
  v4: jest.fn().mockReturnValue('exception-uuid-1234'),
}));

import { requireAuth } from '../shared/authMiddleware';
import { CosmosDBService } from '../shared/cosmosDbService';
import '../functions/createException/index';

const mockRequireAuth = requireAuth as jest.Mock;
const mockExecuteQuery = CosmosDBService.executeQuery as jest.Mock;
const mockCreateItem = CosmosDBService.createItem as jest.Mock;

describe('createException endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('CreateException');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockAdminUser));
    mockExecuteQuery.mockResolvedValue([]);
    mockCreateItem.mockImplementation(async (_container, item) => item);
  });

  it('creates a cancel exception successfully', async () => {
    const response = await handler(makeRequest({
      body: {
        date: '2026-04-06',
        exceptionType: 'cancel',
        reason: 'Holiday',
      },
    }), ctx);

    expect(response.status).toBe(201);
    const body = parseBody(response);
    expect(body.data).toEqual(expect.objectContaining({
      id: 'exception-uuid-1234',
      date: '2026-04-06',
      exceptionType: 'cancel',
      reason: 'Holiday',
    }));
  });

  it('creates an extra exception with sorted time slots', async () => {
    const response = await handler(makeRequest({
      body: {
        date: '2026-04-08',
        exceptionType: 'extra',
        timeSlots: ['09:00', '08:00', '09:00'],
      },
    }), ctx);

    expect(response.status).toBe(201);
    expect(mockCreateItem).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        date: '2026-04-08',
        timeSlots: ['08:00', '09:00'],
      })
    );
  });

  it('checks for duplicates by date before creating', async () => {
    await handler(makeRequest({
      body: {
        date: '2026-04-06',
        exceptionType: 'cancel',
      },
    }), ctx);

    expect(mockExecuteQuery).toHaveBeenCalledWith(
      expect.anything(),
      'SELECT * FROM c WHERE c.date = @date',
      [{ name: '@date', value: '2026-04-06' }]
    );
  });

  it('returns 401 when auth fails', async () => {
    mockRequireAuth.mockResolvedValueOnce({
      status: 401,
      headers: {},
      body: JSON.stringify({ error: 'Autenticación requerida' }),
    });

    const response = await handler(makeRequest({ body: {} }), ctx);
    expect(response.status).toBe(401);
  });

  it('returns 403 when the user is not admin', async () => {
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockMemberUser));

    const response = await handler(makeRequest({
      body: {
        date: '2026-04-06',
        exceptionType: 'cancel',
      },
    }), ctx);

    expect(response.status).toBe(403);
    expect(parseBody(response).error).toBe('Acceso denegado');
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
        date: '04/06/2026',
        exceptionType: 'cancel',
      },
    }), ctx);

    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('La fecha debe tener el formato YYYY-MM-DD');
  });

  it('returns 400 when exceptionType is invalid', async () => {
    const response = await handler(makeRequest({
      body: {
        date: '2026-04-06',
        exceptionType: 'unknown',
      },
    }), ctx);

    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('exceptionType debe ser cancel o extra');
  });

  it('returns 400 when extra has no time slots', async () => {
    const response = await handler(makeRequest({
      body: {
        date: '2026-04-08',
        exceptionType: 'extra',
      },
    }), ctx);

    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('Las excepciones de tipo extra requieren al menos un horario');
  });

  it('returns 409 when an exception already exists for the date', async () => {
    mockExecuteQuery.mockResolvedValueOnce([{ id: 'existing-exception' }]);

    const response = await handler(makeRequest({
      body: {
        date: '2026-04-06',
        exceptionType: 'cancel',
      },
    }), ctx);

    expect(response.status).toBe(409);
    expect(parseBody(response).error).toBe('Ya existe una excepción para esta fecha');
  });

  it('returns 500 when the database throws', async () => {
    mockCreateItem.mockRejectedValueOnce(new Error('DB error'));

    const response = await handler(makeRequest({
      body: {
        date: '2026-04-06',
        exceptionType: 'cancel',
      },
    }), ctx);

    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('Error al crear la excepción');
  });
});