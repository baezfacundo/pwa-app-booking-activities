import { getHandler } from '@azure/functions';
import { makeContext, makeRequest, mockAdminUser, mockMemberUser, parseBody } from './helpers';

jest.mock('../shared/authMiddleware', () => ({
  requireAuth: jest.fn(),
}));

jest.mock('../shared/cosmosDbService', () => ({
  CosmosDBService: {
    getExceptionsContainer: jest.fn(() => ({})),
    executeQuery: jest.fn(),
    deleteItem: jest.fn(),
  },
}));

import { requireAuth } from '../shared/authMiddleware';
import { CosmosDBService } from '../shared/cosmosDbService';
import '../functions/deleteException/index';

const mockRequireAuth = requireAuth as jest.Mock;
const mockExecuteQuery = CosmosDBService.executeQuery as jest.Mock;
const mockDeleteItem = CosmosDBService.deleteItem as jest.Mock;

describe('deleteException endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('DeleteException');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockAdminUser));
    mockExecuteQuery.mockResolvedValue([
      {
        id: 'exception-123',
        date: '2026-04-06',
      },
    ]);
    mockDeleteItem.mockResolvedValue(undefined);
  });

  it('deletes an exception successfully', async () => {
    const response = await handler(makeRequest({
      params: { exceptionId: 'exception-123' },
    }), ctx);

    expect(response.status).toBe(200);
    expect(parseBody(response).data).toEqual({ id: 'exception-123' });
  });

  it('uses date as the partition key when deleting', async () => {
    await handler(makeRequest({
      params: { exceptionId: 'exception-123' },
    }), ctx);

    expect(mockDeleteItem).toHaveBeenCalledWith(
      expect.anything(),
      'exception-123',
      '2026-04-06'
    );
  });

  it('returns 401 when auth fails', async () => {
    mockRequireAuth.mockResolvedValueOnce({
      status: 401,
      headers: {},
      body: JSON.stringify({ error: 'Autenticación requerida' }),
    });

    const response = await handler(makeRequest({ params: { exceptionId: 'exception-123' } }), ctx);
    expect(response.status).toBe(401);
  });

  it('returns 403 when the user is not admin', async () => {
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockMemberUser));

    const response = await handler(makeRequest({
      params: { exceptionId: 'exception-123' },
    }), ctx);

    expect(response.status).toBe(403);
    expect(parseBody(response).error).toBe('Acceso denegado');
  });

  it('returns 400 when exceptionId is missing', async () => {
    const response = await handler(makeRequest({ params: {} }), ctx);

    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('El ID de la excepción es obligatorio');
  });

  it('returns 404 when the exception does not exist', async () => {
    mockExecuteQuery.mockResolvedValueOnce([]);

    const response = await handler(makeRequest({
      params: { exceptionId: 'missing-exception' },
    }), ctx);

    expect(response.status).toBe(404);
    expect(parseBody(response).error).toBe('Excepción no encontrada');
  });

  it('returns 500 when the database delete throws', async () => {
    mockDeleteItem.mockRejectedValueOnce(new Error('DB error'));

    const response = await handler(makeRequest({
      params: { exceptionId: 'exception-123' },
    }), ctx);

    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('Error al eliminar la excepción');
  });
});