import { getHandler } from '@azure/functions';
import { makeContext, makeRequest, mockAdminUser, mockMemberUser, parseBody } from './helpers';

jest.mock('../shared/authMiddleware', () => ({
  requireAuth: jest.fn(),
}));

jest.mock('../shared/cosmosDbService', () => ({
  CosmosDBService: {
    getSettingsContainer: jest.fn(() => ({})),
    getWeeklyRosterContainer: jest.fn(() => ({})),
    getUsersContainer: jest.fn(() => ({})),
    getItem: jest.fn(),
    replaceItem: jest.fn(),
    deleteItem: jest.fn(),
    createItem: jest.fn(),
  },
}));

import { requireAuth } from '../shared/authMiddleware';
import { CosmosDBService } from '../shared/cosmosDbService';
import '../functions/updateWeeklySlots/index';

const mockRequireAuth = requireAuth as jest.Mock;
const mockGetItem = CosmosDBService.getItem as jest.Mock;
const mockReplaceItem = CosmosDBService.replaceItem as jest.Mock;
const mockDeleteItem = CosmosDBService.deleteItem as jest.Mock;
const mockCreateItem = CosmosDBService.createItem as jest.Mock;

describe('updateWeeklySlots endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('UpdateWeeklySlots');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockAdminUser));
    mockGetItem.mockResolvedValue({
      id: 'weeklySlots',
      type: 'weeklySlots',
      defaultCapacity: 9,
      availableSlots: {
        monday: ['09:00'],
      },
    });
    mockReplaceItem.mockImplementation(async (_container, item) => item);
    mockDeleteItem.mockResolvedValue(undefined);
    mockCreateItem.mockResolvedValue({});
  });

  it('updates weekly slots for admins', async () => {
    const response = await handler(makeRequest({
      body: {
        availableSlots: {
          monday: ['09:00', '10:00'],
          wednesday: ['15:00'],
        },
      },
    }), ctx);

    expect(response.status).toBe(200);
    expect(parseBody(response).data).toEqual(expect.objectContaining({
      id: 'weeklySlots',
      type: 'weeklySlots',
      defaultCapacity: 9,
      availableSlots: {
        monday: ['09:00', '10:00'],
        wednesday: ['15:00'],
      },
    }));
  });

  it('replaces the item using type as partition key', async () => {
    await handler(makeRequest({
      body: {
        availableSlots: {
          monday: ['10:00', '09:00'],
        },
      },
    }), ctx);

    expect(mockReplaceItem).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        id: 'weeklySlots',
        type: 'weeklySlots',
        defaultCapacity: 9,
        availableSlots: {
          monday: ['09:00', '10:00'],
        },
      }),
      'weeklySlots'
    );
  });

  it('persists a fallback defaultCapacity when the current document does not include it', async () => {
    mockGetItem.mockResolvedValueOnce({
      id: 'weeklySlots',
      type: 'weeklySlots',
      availableSlots: {
        monday: ['09:00'],
      },
    });

    await handler(makeRequest({
      body: {
        availableSlots: {
          monday: ['09:00'],
        },
      },
    }), ctx);

    expect(mockReplaceItem).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        defaultCapacity: 7,
      }),
      'weeklySlots'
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

  it('returns 403 for non-admin users', async () => {
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockMemberUser));

    const response = await handler(makeRequest({
      body: {
        availableSlots: { monday: ['09:00'] },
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

  it('returns 400 for invalid availableSlots payload', async () => {
    const response = await handler(makeRequest({
      body: {
        availableSlots: {
          monday: ['09:00', 'bad-time'],
        },
      },
    }), ctx);

    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('availableSlots debe ser un objeto con IDs de día válidos y arreglos HH:MM');
  });

  it('returns 400 for out-of-range times like "99:99"', async () => {
    const response = await handler(makeRequest({
      body: {
        availableSlots: {
          monday: ['99:99'],
        },
      },
    }), ctx);

    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('availableSlots debe ser un objeto con IDs de día válidos y arreglos HH:MM');
  });

  it('returns 404 when settings are not found', async () => {
    mockGetItem.mockRejectedValueOnce(new Error('Item not found: weeklySlots'));

    const response = await handler(makeRequest({
      body: {
        availableSlots: { monday: ['09:00'] },
      },
    }), ctx);

    expect(response.status).toBe(404);
    expect(parseBody(response).error).toBe('Configuración de horarios no encontrada');
  });

  it('returns 500 when the database throws', async () => {
    mockReplaceItem.mockRejectedValueOnce(new Error('DB error'));

    const response = await handler(makeRequest({
      body: {
        availableSlots: { monday: ['09:00'] },
      },
    }), ctx);

    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('Error al actualizar la configuración de horarios');
  });
});

describe('updateWeeklySlots - cascade: user defaultSchedule cleanup when day is removed', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('UpdateWeeklySlots');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockAdminUser));
    mockReplaceItem.mockImplementation(async (_container, item) => item);
    mockDeleteItem.mockResolvedValue(undefined);
    mockCreateItem.mockResolvedValue({});
  });

  it('deletes all roster slots for a fully removed day', async () => {
    mockGetItem.mockResolvedValueOnce({
      id: 'weeklySlots',
      type: 'weeklySlots',
      defaultCapacity: 7,
      availableSlots: { monday: ['09:00', '10:00'] },
    })
      .mockResolvedValueOnce({ id: 'monday|09:00', dayOfWeek: 'monday', users: [], totalUsers: 0 })
      .mockResolvedValueOnce({ id: 'monday|10:00', dayOfWeek: 'monday', users: [], totalUsers: 0 });

    const response = await handler(makeRequest({ body: { availableSlots: {} } }), ctx);

    expect(response.status).toBe(200);
    expect(mockDeleteItem).toHaveBeenCalledWith(expect.anything(), 'monday|09:00', 'monday');
    expect(mockDeleteItem).toHaveBeenCalledWith(expect.anything(), 'monday|10:00', 'monday');
  });

  it('removes the deleted day from affected users defaultSchedule', async () => {
    mockGetItem
      .mockResolvedValueOnce({
        id: 'weeklySlots',
        type: 'weeklySlots',
        defaultCapacity: 7,
        availableSlots: { monday: ['09:00'], tuesday: ['10:00'] },
      })
      // roster slots read before deletion (tuesday is fully removed)
      .mockResolvedValueOnce({
        id: 'tuesday|10:00',
        dayOfWeek: 'tuesday',
        users: [{ userId: 'user-abc' }],
        totalUsers: 1,
      })
      // user fetch for cascade update
      .mockResolvedValueOnce({
        id: 'user-abc',
        defaultSchedule: [
          { day: 'tuesday', time: '10:00' },
          { day: 'monday', time: '09:00' },
        ],
      });

    const response = await handler(makeRequest({
      body: { availableSlots: { monday: ['09:00'] } },
    }), ctx);

    expect(response.status).toBe(200);
    // replaceItem: once for settings, once for the affected user
    expect(mockReplaceItem).toHaveBeenCalledTimes(2);
    expect(mockReplaceItem).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        id: 'user-abc',
        defaultSchedule: [{ day: 'monday', time: '09:00' }],
      }),
      'user-abc',
    );
  });

  it('removes the deleted day from multiple users across multiple roster slots', async () => {
    mockGetItem
      .mockResolvedValueOnce({
        id: 'weeklySlots',
        type: 'weeklySlots',
        defaultCapacity: 7,
        availableSlots: { friday: ['09:00', '10:00'] },
      })
      // roster friday|09:00 has two users
      .mockResolvedValueOnce({
        id: 'friday|09:00',
        dayOfWeek: 'friday',
        users: [{ userId: 'user-1' }, { userId: 'user-2' }],
        totalUsers: 2,
      })
      // roster friday|10:00 has one more user
      .mockResolvedValueOnce({
        id: 'friday|10:00',
        dayOfWeek: 'friday',
        users: [{ userId: 'user-3' }],
        totalUsers: 1,
      })
      // user-1 fetch
      .mockResolvedValueOnce({
        id: 'user-1',
        defaultSchedule: [{ day: 'friday', time: '09:00' }, { day: 'monday', time: '08:00' }],
      })
      // user-2 fetch
      .mockResolvedValueOnce({
        id: 'user-2',
        defaultSchedule: [{ day: 'friday', time: '09:00' }],
      })
      // user-3 fetch
      .mockResolvedValueOnce({
        id: 'user-3',
        defaultSchedule: [{ day: 'friday', time: '10:00' }],
      });

    const response = await handler(makeRequest({ body: { availableSlots: {} } }), ctx);

    expect(response.status).toBe(200);
    // settings + 3 users
    expect(mockReplaceItem).toHaveBeenCalledTimes(4);
    expect(mockReplaceItem).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        id: 'user-1',
        defaultSchedule: [{ day: 'monday', time: '08:00' }],
      }),
      'user-1',
    );
    expect(mockReplaceItem).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ id: 'user-2', defaultSchedule: [] }),
      'user-2',
    );
    expect(mockReplaceItem).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ id: 'user-3', defaultSchedule: [] }),
      'user-3',
    );
  });

  it('reads the roster slot and cleans up user schedule when only a time is removed (day still present)', async () => {
    mockGetItem
      .mockResolvedValueOnce({
        id: 'weeklySlots',
        type: 'weeklySlots',
        defaultCapacity: 7,
        availableSlots: { monday: ['09:00', '10:00'] },
      })
      // roster slot for the removed time
      .mockResolvedValueOnce({
        id: 'monday|10:00',
        dayOfWeek: 'monday',
        users: [{ userId: 'user-x' }],
        totalUsers: 1,
      })
      // user fetch for cascade update
      .mockResolvedValueOnce({
        id: 'user-x',
        defaultSchedule: [
          { day: 'monday', time: '09:00' },
          { day: 'monday', time: '10:00' },
        ],
      });

    const response = await handler(makeRequest({
      body: { availableSlots: { monday: ['09:00'] } }, // remove only 10:00
    }), ctx);

    expect(response.status).toBe(200);
    // getItem called for settings + roster slot + user
    expect(mockGetItem).toHaveBeenCalledTimes(3);
    // deleteItem called for the removed slot
    expect(mockDeleteItem).toHaveBeenCalledWith(expect.anything(), 'monday|10:00', 'monday');
    // replaceItem called for settings + the affected user
    expect(mockReplaceItem).toHaveBeenCalledTimes(2);
    expect(mockReplaceItem).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        id: 'user-x',
        defaultSchedule: [{ day: 'monday', time: '09:00' }],
      }),
      'user-x',
    );
  });

  it('deletes the roster slot but skips user updates when the removed time slot has no users', async () => {
    mockGetItem
      .mockResolvedValueOnce({
        id: 'weeklySlots',
        type: 'weeklySlots',
        defaultCapacity: 7,
        availableSlots: { monday: ['09:00', '10:00'] },
      })
      // roster slot for the removed time has no users
      .mockResolvedValueOnce({
        id: 'monday|10:00',
        dayOfWeek: 'monday',
        users: [],
        totalUsers: 0,
      });

    const response = await handler(makeRequest({
      body: { availableSlots: { monday: ['09:00'] } }, // remove only 10:00
    }), ctx);

    expect(response.status).toBe(200);
    // getItem called for settings + roster slot only (no user fetch needed)
    expect(mockGetItem).toHaveBeenCalledTimes(2);
    // deleteItem called for the removed slot
    expect(mockDeleteItem).toHaveBeenCalledWith(expect.anything(), 'monday|10:00', 'monday');
    // replaceItem called only once (settings update, no users to update)
    expect(mockReplaceItem).toHaveBeenCalledTimes(1);
  });

  it('handles a not-found roster slot gracefully during day removal', async () => {
    mockGetItem
      .mockResolvedValueOnce({
        id: 'weeklySlots',
        type: 'weeklySlots',
        defaultCapacity: 7,
        availableSlots: { thursday: ['09:00'] },
      })
      // roster slot not found
      .mockRejectedValueOnce(new Error('Item not found: thursday|09:00'));

    const response = await handler(makeRequest({ body: { availableSlots: {} } }), ctx);

    expect(response.status).toBe(200);
    // deleteItem still attempted
    expect(mockDeleteItem).toHaveBeenCalledWith(expect.anything(), 'thursday|09:00', 'thursday');
    // no user updates since no users were collected
    expect(mockReplaceItem).toHaveBeenCalledTimes(1); // only settings
  });

  it('handles a not-found user gracefully during defaultSchedule cleanup', async () => {
    mockGetItem
      .mockResolvedValueOnce({
        id: 'weeklySlots',
        type: 'weeklySlots',
        defaultCapacity: 7,
        availableSlots: { wednesday: ['11:00'] },
      })
      .mockResolvedValueOnce({
        id: 'wednesday|11:00',
        dayOfWeek: 'wednesday',
        users: [{ userId: 'ghost-user' }],
        totalUsers: 1,
      })
      .mockRejectedValueOnce(new Error('Item not found: ghost-user'));

    const response = await handler(makeRequest({ body: { availableSlots: {} } }), ctx);

    expect(response.status).toBe(200);
  });
});