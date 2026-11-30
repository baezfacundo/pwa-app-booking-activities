import { getHandler } from '@azure/functions';
import { makeContext, makeRequest, mockMemberUser, parseBody } from './helpers';

jest.mock('../shared/authMiddleware', () => ({
  requireAuth: jest.fn(),
}));

jest.mock('../shared/cosmosDbService', () => ({
  CosmosDBService: {
    getSettingsContainer: jest.fn(() => ({})),
    getItem: jest.fn(),
  },
}));

import { requireAuth } from '../shared/authMiddleware';
import { CosmosDBService } from '../shared/cosmosDbService';
import '../functions/getWeeklySlots/index';

const mockRequireAuth = requireAuth as jest.Mock;
const mockGetItem = CosmosDBService.getItem as jest.Mock;

describe('getWeeklySlots endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('GetWeeklySlots');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockMemberUser));
    mockGetItem.mockResolvedValue({
      id: 'weeklySlots',
      type: 'weeklySlots',
      defaultCapacity: 9,
      availableSlots: {
        monday: ['09:00', '10:00'],
        wednesday: ['15:00'],
      },
    });
  });

  it('returns weekly slots settings for authenticated users', async () => {
    const response = await handler(makeRequest(), ctx);

    expect(response.status).toBe(200);
    expect(parseBody(response).data).toEqual(expect.objectContaining({
      id: 'weeklySlots',
      type: 'weeklySlots',
      defaultCapacity: 9,
    }));
  });

  it('returns a default capacity fallback when the document does not include it', async () => {
    mockGetItem.mockResolvedValueOnce({
      id: 'weeklySlots',
      type: 'weeklySlots',
      availableSlots: {
        monday: ['09:00'],
      },
    });

    const response = await handler(makeRequest(), ctx);

    expect(response.status).toBe(200);
    expect(parseBody(response).data.defaultCapacity).toBe(7);
  });

  it('reads the weeklySlots item using type as partition key', async () => {
    await handler(makeRequest(), ctx);

    expect(mockGetItem).toHaveBeenCalledWith(expect.anything(), 'weeklySlots', 'weeklySlots');
  });

  it('returns 401 when auth fails', async () => {
    mockRequireAuth.mockResolvedValueOnce({
      status: 401,
      headers: {},
      body: JSON.stringify({ error: 'Autenticación requerida' }),
    });

    const response = await handler(makeRequest(), ctx);
    expect(response.status).toBe(401);
  });

  it('returns 404 when settings are not found', async () => {
    mockGetItem.mockRejectedValueOnce(new Error('Item not found: weeklySlots'));

    const response = await handler(makeRequest(), ctx);
    expect(response.status).toBe(404);
    expect(parseBody(response).error).toBe('Configuración de horarios no encontrada');
  });

  it('returns 500 when the database throws', async () => {
    mockGetItem.mockRejectedValueOnce(new Error('DB error'));

    const response = await handler(makeRequest(), ctx);
    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('Error al obtener la configuración de horarios');
  });
});