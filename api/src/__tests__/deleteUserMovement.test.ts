import { getHandler } from '@azure/functions';
import { makeRequest, makeContext, parseBody, mockMemberUser, mockAdminUser } from './helpers';

jest.mock('../shared/authMiddleware', () => ({
  requireAuth: jest.fn(),
}));

jest.mock('../shared/cosmosDbService', () => ({
  CosmosDBService: {
    getUserMovementsContainer: jest.fn(() => ({})),
    getItem: jest.fn(),
    deleteItem: jest.fn(),
  },
}));

import { requireAuth } from '../shared/authMiddleware';
import { CosmosDBService } from '../shared/cosmosDbService';
import '../functions/deleteUserMovement/index';

const mockRequireAuth = requireAuth as jest.Mock;
const mockGetItem = CosmosDBService.getItem as jest.Mock;
const mockDeleteItem = CosmosDBService.deleteItem as jest.Mock;
const movementId = '2024-03-15|09:00';

const sampleMovement = {
  id: movementId,
  userId: 'user-123',
  movementType: 'enroll',
  fromSlot: movementId,
  createdAt: '2024-03-15T09:00:00Z',
};

describe('deleteUserMovement endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('DeleteUserMovement');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockMemberUser));
    mockGetItem.mockResolvedValue(sampleMovement);
    mockDeleteItem.mockResolvedValue(undefined);
  });

  // ── Happy path ───────────────────────────────────────────────────────────
  it('should return 200 when user deletes own movement', async () => {
    const req = makeRequest({
      params: { movementId },
    });

    const response = await handler(req, ctx);

    expect(response.status).toBe(200);
    expect(parseBody(response).data.message).toBe('User movement deleted successfully');
  });

  it('should call deleteItem with correct movementId and userId', async () => {
    const req = makeRequest({
      params: { movementId },
    });

    await handler(req, ctx);

    expect(mockDeleteItem).toHaveBeenCalledWith(
      expect.anything(),
      movementId,
      'user-123'
    );
  });

  it('should allow admin to delete any movement', async () => {
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockAdminUser));

    const req = makeRequest({
      params: { movementId },
      query: { userId: 'user-123' },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(200);
  });

  // ── Missing auth (401) ───────────────────────────────────────────────────
  it('should return 401 when not authenticated', async () => {
    mockRequireAuth.mockResolvedValueOnce({
      status: 401,
      headers: {},
      body: JSON.stringify({ error: 'Autenticación requerida' }),
    });

    const req = makeRequest({
      params: { movementId },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(401);
  });

  // ── Validation errors (400) ──────────────────────────────────────────────
  it('should return 400 when movementId param is missing', async () => {
    const req = makeRequest({
      params: {},
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('El ID del movimiento es obligatorio');
  });

  it('should use the authenticated userId when query param is missing', async () => {
    const req = makeRequest({
      params: { movementId },
    });
    await handler(req, ctx);
    expect(mockGetItem).toHaveBeenCalledWith(expect.anything(), movementId, 'user-123');
  });

  it('should return 400 when movementId is not a valid slot key', async () => {
    const req = makeRequest({
      params: { movementId: 'movement-abc' },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('movementId debe tener el formato YYYY-MM-DD|HH:MM');
  });

  // ── Not found (404) ──────────────────────────────────────────────────────
  it('should return 404 when movement is not found', async () => {
    mockGetItem.mockRejectedValueOnce(new Error('Not found'));

    const req = makeRequest({
      params: { movementId: '2024-03-16|09:00' },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(404);
    expect(parseBody(response).error).toBe('Movimiento de usuario no encontrado');
  });

  // ── Forbidden (403) ──────────────────────────────────────────────────────
  it('should return 403 when user tries to delete another user movement', async () => {
    // Movement belongs to a different user
    mockGetItem.mockResolvedValueOnce({ ...sampleMovement, userId: 'other-user-999' });

    const req = makeRequest({
      params: { movementId },
      query: { userId: 'other-user-999' },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(403);
    expect(parseBody(response).error).toBe('Acceso denegado');
  });

  // ── Server error (500) ───────────────────────────────────────────────────
  it('should return 500 when deleteItem throws', async () => {
    mockDeleteItem.mockRejectedValueOnce(new Error('Delete failed'));

    const req = makeRequest({
      params: { movementId },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('Error al eliminar el movimiento de usuario');
  });
});
