import { getHandler } from '@azure/functions';
import { makeRequest, makeContext, parseBody, mockMemberUser, mockAdminUser } from './helpers';

jest.mock('../shared/authMiddleware', () => ({
  requireAuth: jest.fn(),
}));

jest.mock('../shared/cosmosDbService', () => ({
  CosmosDBService: {
    getSettingsContainer: jest.fn(() => ({})),
    getUsersContainer: jest.fn(() => ({})),
    getUserMovementsContainer: jest.fn(() => ({})),
    getExceptionsContainer: jest.fn(() => ({})),
    getItem: jest.fn(),
    executeQuery: jest.fn(),
    createItem: jest.fn(),
  },
}));

jest.mock('uuid', () => ({
  v4: jest.fn().mockReturnValue('test-uuid-1234'),
}));

import { requireAuth } from '../shared/authMiddleware';
import { CosmosDBService } from '../shared/cosmosDbService';
import '../functions/createUserMovement/index';

const mockRequireAuth = requireAuth as jest.Mock;
const mockGetItem = CosmosDBService.getItem as jest.Mock;
const mockExecuteQuery = CosmosDBService.executeQuery as jest.Mock;
const mockCreateItem = CosmosDBService.createItem as jest.Mock;

const validBody = {
  userId: 'user-123',
  movementType: 'enroll',
  fromSlot: '2024-03-15|09:00',
};

describe('createUserMovement endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('CreateUserMovement');
  });

  beforeEach(() => {
    const weeklySlotsSettings = {
      id: 'weeklySlots',
      type: 'weeklySlots',
      defaultCapacity: 2,
      availableSlots: {
        friday: ['09:00'],
      },
    };

    ctx = makeContext();
    jest.clearAllMocks();
    mockGetItem.mockReset();
    mockExecuteQuery.mockReset();
    mockCreateItem.mockReset();
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockMemberUser));
    mockGetItem.mockImplementation(async (_container, id) => {
      if (id === 'weeklySlots') {
        return weeklySlotsSettings;
      }

      if (id === 'user-123' || id === 'other-user-999') {
        return { id, weeklyLimit: 3 };
      }

      return { id };
    });
    mockExecuteQuery.mockResolvedValue([]);
    mockCreateItem.mockImplementation(async (_container, item) => item);
  });

  // ── Happy path ───────────────────────────────────────────────────────────
  it('should return 201 with created movement on success', async () => {
    const req = makeRequest({ body: validBody });

    const response = await handler(req, ctx);

    expect(response.status).toBe(201);
    const body = parseBody(response);
    expect(body.data).toBeDefined();
    expect(body.data.movementType).toBe('enroll');
    expect(body.data.fromSlot).toBe('2024-03-15|09:00');
    expect(body.data.id).toBe('2024-03-15|09:00');
  });

  it('should set createdAt timestamp on the movement', async () => {
    const req = makeRequest({ body: validBody });
    const before = new Date();
    const response = await handler(req, ctx);
    const after = new Date();

    const body = parseBody(response);
    const createdAt = new Date(body.data.createdAt);
    expect(createdAt.getTime()).toBeGreaterThanOrEqual(before.getTime() - 1000);
    expect(createdAt.getTime()).toBeLessThanOrEqual(after.getTime() + 1000);
  });

  it('should allow admin to create movement for any user', async () => {
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockAdminUser));

    const req = makeRequest({
      body: { ...validBody, userId: 'other-user-999' },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(201);
  });

  it('should return 409 when a slot is already full for a booking-like movement', async () => {
    mockGetItem
      .mockResolvedValueOnce({ id: 'user-123', weeklyLimit: 3 })
      .mockResolvedValueOnce({
        id: 'weeklySlots',
        type: 'weeklySlots',
        defaultCapacity: 1,
        availableSlots: {
          friday: ['09:00'],
        },
      });

    mockExecuteQuery
      .mockResolvedValueOnce([]) // weekMovements
      .mockResolvedValueOnce([]) // exceptions
      .mockResolvedValueOnce([
        {
          userId: 'other-user',
          isActive: true,
          defaultSchedule: [{ day: 'friday', time: '09:00' }],
        },
      ]) // activeUsers
      .mockResolvedValueOnce([]); // slotMovements

    const response = await handler(makeRequest({
      body: {
        userId: 'user-123',
        movementType: 'enroll',
        fromSlot: '2024-03-15|09:00',
      },
    }), ctx);

    expect(response.status).toBe(409);
    expect(parseBody(response).error).toBe('SLOT_FULL');
    expect(mockCreateItem).not.toHaveBeenCalled();
  });

  it('should allow a booking-like movement when the slot still has capacity', async () => {
    mockGetItem
      .mockResolvedValueOnce({ id: 'user-123', weeklyLimit: 3 })
      .mockResolvedValueOnce({
        id: 'weeklySlots',
        type: 'weeklySlots',
        defaultCapacity: 2,
        availableSlots: {
          friday: ['09:00'],
        },
      });

    mockExecuteQuery
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          userId: 'other-user',
          isActive: true,
          defaultSchedule: [{ day: 'friday', time: '09:00' }],
        },
      ])
      .mockResolvedValueOnce([]);

    const response = await handler(makeRequest({
      body: {
        userId: 'user-123',
        movementType: 'enroll',
        fromSlot: '2024-03-15|09:00',
      },
    }), ctx);

    expect(response.status).toBe(201);
    expect(parseBody(response).data.movementType).toBe('enroll');
  });

  it('should allow cancel movements without slot-capacity validation', async () => {
    mockGetItem.mockResolvedValueOnce({
      id: 'weeklySlots',
      type: 'weeklySlots',
      defaultCapacity: 1,
      availableSlots: {
        friday: [],
      },
    });

    const response = await handler(makeRequest({
      body: {
        userId: 'user-123',
        movementType: 'cancel',
        fromSlot: '2024-03-15|09:00',
      },
    }), ctx);

    expect(response.status).toBe(201);
    expect(mockCreateItem).toHaveBeenCalled();
  });

  // ── Missing auth (401) ───────────────────────────────────────────────────
  it('should return 401 when not authenticated', async () => {
    mockRequireAuth.mockResolvedValueOnce({
      status: 401,
      headers: {},
      body: JSON.stringify({ error: 'Autenticación requerida' }),
    });

    const req = makeRequest({ body: validBody });
    const response = await handler(req, ctx);
    expect(response.status).toBe(401);
  });

  // ── Validation errors (400) ──────────────────────────────────────────────
  it('should return 400 for invalid JSON', async () => {
    const req = {
      headers: { get: () => null },
      params: {},
      query: { get: () => null },
      json: async () => { throw new SyntaxError('Bad JSON'); },
    };
    mockRequireAuth.mockImplementation((req: any, _ctx: any, h: any) => h(req, _ctx, mockMemberUser));
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('Formato JSON inválido');
  });

  it('should return 400 when userId is missing', async () => {
    const req = makeRequest({ body: { movementType: 'enroll', fromSlot: '2024-03-15|09:00' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    const body = parseBody(response);
    expect(body.details).toContain('userId es obligatorio');
  });

  it('should return 400 when movementType is missing', async () => {
    const req = makeRequest({ body: { userId: 'user-123', fromSlot: '2024-03-15|09:00' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    const body = parseBody(response);
    expect(body.details).toContain('movementType es obligatorio');
  });

  it('should return 400 when fromSlot is missing', async () => {
    const req = makeRequest({ body: { userId: 'user-123', movementType: 'enroll' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    const body = parseBody(response);
    expect(body.details).toContain('fromSlot es obligatorio');
  });

  it('should return 400 when movementType is not enroll or cancel', async () => {
    const req = makeRequest({ body: { ...validBody, movementType: 'checkin' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    const body = parseBody(response);
    expect(body.details).toContain('movementType debe ser uno de: enroll, cancel');
  });

  it('should return 400 when fromSlot does not contain pipe separator', async () => {
    const req = makeRequest({
      body: { ...validBody, fromSlot: '2024-03-15 09:00' }, // no pipe
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    const body = parseBody(response);
    expect(body.details).toContain("fromSlot debe tener el formato 'YYYY-MM-DD|HH:MM'");
  });

  it('should return 400 with all errors when all required fields missing', async () => {
    const req = makeRequest({ body: {} });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    const body = parseBody(response);
    expect(body.details).toHaveLength(3); // userId, movementType, fromSlot
  });

  // ── Forbidden (403) ──────────────────────────────────────────────────────
  it('should return 403 when user tries to create movement for another user', async () => {
    const req = makeRequest({
      body: { ...validBody, userId: 'other-user-999' },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(403);
    expect(parseBody(response).error).toBe('Acceso denegado');
  });

  // ── Server error (500) ───────────────────────────────────────────────────
  it('should return 500 when database throws', async () => {
    mockCreateItem.mockRejectedValueOnce(new Error('DB error'));

    const req = makeRequest({ body: validBody });
    const response = await handler(req, ctx);
    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('Error al crear el movimiento de usuario');
  });

  it('should return 409 when a movement already exists for the slot', async () => {
    mockCreateItem.mockRejectedValueOnce({ statusCode: 409 });

    const req = makeRequest({ body: validBody });
    const response = await handler(req, ctx);
    expect(response.status).toBe(409);
    expect(parseBody(response).error).toBe('Ya existe un movimiento de usuario para este usuario y horario');
  });

  // ── Weekly limit validation ──────────────────────────────────────────────
  it('should return 409 when weekly limit is reached (explicit enroll movements)', async () => {
    // Call sequence: getItem(user) → executeQuery(weekMovements) → getItem(weeklySlots) → ...
    mockGetItem
      .mockResolvedValueOnce({ id: 'user-123', weeklyLimit: 2 })  // validateWeeklyLimit: user
      .mockResolvedValueOnce({
        id: 'weeklySlots',
        defaultCapacity: 2,
        availableSlots: { friday: ['09:00'] },
      });                                                           // validateSlotAvailability: weeklySlots

    mockExecuteQuery
      .mockResolvedValueOnce([                                      // validateWeeklyLimit: weekMovements
        { userId: 'user-123', movementType: 'enroll', fromSlot: '2024-03-11|09:00', createdAt: '2024-03-10T10:00:00Z' },
        { userId: 'user-123', movementType: 'enroll', fromSlot: '2024-03-13|09:00', createdAt: '2024-03-10T10:01:00Z' },
      ])
      .mockResolvedValueOnce([])                                    // validateSlotAvailability: exceptions
      .mockResolvedValueOnce([])                                    // validateSlotAvailability: activeUsers
      .mockResolvedValueOnce([]);                                   // validateSlotAvailability: cancellations

    const response = await handler(makeRequest({ body: validBody }), ctx);

    expect(response.status).toBe(409);
    expect(parseBody(response).error).toBe('WEEKLY_BOOKING_LIMIT_REACHED');
    expect(mockCreateItem).not.toHaveBeenCalled();
  });

  it('should allow enroll when weekly limit not yet reached', async () => {
    mockGetItem
      .mockResolvedValueOnce({ id: 'user-123', weeklyLimit: 3 })   // validateWeeklyLimit: user
      .mockResolvedValueOnce({
        id: 'weeklySlots',
        defaultCapacity: 5,
        availableSlots: { friday: ['09:00'] },
      });                                                           // validateSlotAvailability: weeklySlots

    mockExecuteQuery
      .mockResolvedValueOnce([                                      // validateWeeklyLimit: weekMovements
        { userId: 'user-123', movementType: 'enroll', fromSlot: '2024-03-11|09:00', createdAt: '2024-03-10T10:00:00Z' },
        { userId: 'user-123', movementType: 'enroll', fromSlot: '2024-03-13|09:00', createdAt: '2024-03-10T10:01:00Z' },
      ])
      .mockResolvedValueOnce([])                                    // validateSlotAvailability: exceptions
      .mockResolvedValueOnce([])                                    // validateSlotAvailability: activeUsers
      .mockResolvedValueOnce([]);                                   // validateSlotAvailability: cancellations

    const response = await handler(makeRequest({ body: validBody }), ctx);

    expect(response.status).toBe(201);
    expect(parseBody(response).data.movementType).toBe('enroll');
  });

  it('should count default schedule slots toward weekly limit', async () => {
    // User has defaultSchedule Mon+Wed → already counts as 2 active slots
    mockGetItem
      .mockResolvedValueOnce({
        id: 'user-123',
        weeklyLimit: 2,
        defaultSchedule: [
          { day: 'monday', time: '09:00' },
          { day: 'wednesday', time: '09:00' },
        ],
      })
      .mockResolvedValueOnce({
        id: 'weeklySlots',
        defaultCapacity: 5,
        availableSlots: { friday: ['09:00'] },
      });

    mockExecuteQuery
      .mockResolvedValueOnce([])   // no explicit movements this week
      .mockResolvedValueOnce([])   // exceptions
      .mockResolvedValueOnce([])   // activeUsers
      .mockResolvedValueOnce([]);  // cancellations

    // fromSlot '2024-03-15|09:00' = Friday, week is Mon 2024-03-11 to Sun 2024-03-17
    const response = await handler(makeRequest({ body: validBody }), ctx);

    expect(response.status).toBe(409);
    expect(parseBody(response).error).toBe('WEEKLY_BOOKING_LIMIT_REACHED');
  });

  it('should not count cancelled default schedule slots toward limit', async () => {
    // User has defaultSchedule Mon+Wed, but cancelled Mon → only 1 active
    mockGetItem
      .mockResolvedValueOnce({
        id: 'user-123',
        weeklyLimit: 2,
        defaultSchedule: [
          { day: 'monday', time: '09:00' },
          { day: 'wednesday', time: '09:00' },
        ],
      })
      .mockResolvedValueOnce({
        id: 'weeklySlots',
        defaultCapacity: 5,
        availableSlots: { friday: ['09:00'] },
      });

    mockExecuteQuery
      .mockResolvedValueOnce([                                      // Mon was explicitly cancelled
        { userId: 'user-123', movementType: 'cancel', fromSlot: '2024-03-11|09:00', createdAt: '2024-03-10T10:00:00Z' },
      ])
      .mockResolvedValueOnce([])   // exceptions
      .mockResolvedValueOnce([])   // activeUsers
      .mockResolvedValueOnce([]);  // cancellations

    // activeCount: Mon (cancelled → skip) + Wed (no movement → +1) = 1 < 2 → should allow
    const response = await handler(makeRequest({ body: validBody }), ctx);

    expect(response.status).toBe(201);
  });

  it('should allow enroll when user cancelled their only default slot (weeklyLimit=1)', async () => {
    // User has weeklyLimit=1 with a single default slot on Monday.
    // They cancelled that Monday default → activeCount = 0 < 1 → Friday enroll must be allowed.
    mockGetItem
      .mockResolvedValueOnce({
        id: 'user-123',
        weeklyLimit: 1,
        defaultSchedule: [{ day: 'monday', time: '09:00' }],
      })
      .mockResolvedValueOnce({
        id: 'weeklySlots',
        defaultCapacity: 5,
        availableSlots: { friday: ['09:00'] },
      });

    mockExecuteQuery
      .mockResolvedValueOnce([                                      // Monday default was cancelled
        { userId: 'user-123', movementType: 'cancel', fromSlot: '2024-03-11|09:00', createdAt: '2024-03-10T10:00:00Z' },
      ])
      .mockResolvedValueOnce([])   // exceptions
      .mockResolvedValueOnce([])   // activeUsers
      .mockResolvedValueOnce([]);  // slot movements

    // activeCount: Mon (cancel → skip) = 0 < weeklyLimit 1 → enroll must succeed
    const response = await handler(makeRequest({ body: validBody }), ctx);

    expect(response.status).toBe(201);
    expect(parseBody(response).data.fromSlot).toBe('2024-03-15|09:00');
  });

  it('should return 409 when weeklyLimit is not set', async () => {
    mockGetItem
      .mockResolvedValueOnce({ id: 'user-123' })  // no weeklyLimit field
      .mockResolvedValueOnce({
        id: 'weeklySlots',
        defaultCapacity: 5,
        availableSlots: { friday: ['09:00'] },
      });

    mockExecuteQuery
      .mockResolvedValueOnce([
        { userId: 'user-123', movementType: 'enroll', fromSlot: '2024-03-11|09:00', createdAt: '2024-03-10T10:00:00Z' },
        { userId: 'user-123', movementType: 'enroll', fromSlot: '2024-03-12|09:00', createdAt: '2024-03-10T10:01:00Z' },
        { userId: 'user-123', movementType: 'enroll', fromSlot: '2024-03-13|09:00', createdAt: '2024-03-10T10:02:00Z' },
      ])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const response = await handler(makeRequest({ body: validBody }), ctx);

    expect(response.status).toBe(409);
    expect(parseBody(response).error).toBe('WEEKLY_LIMIT_NOT_DEFINED');
    expect(mockCreateItem).not.toHaveBeenCalled();
  });

  it('should not apply weekly limit check to cancel movements', async () => {
    // Cancels bypass weekly limit AND slot-capacity validation entirely
    const response = await handler(makeRequest({
      body: { ...validBody, movementType: 'cancel' },
    }), ctx);

    expect(response.status).toBe(201);
    // getItem and executeQuery should not be called for weekly limit or capacity checks
    expect(mockGetItem).not.toHaveBeenCalled();
  });

  // ── Real-world scenario: user 30dcae5a, week of Apr 13 2026 ─────────────
  describe('user 30dcae5a — weeklyLimit=3, defaultSchedule Mon 09:00', () => {
    const REAL_USER_ID = '30dcae5a-4d1a-4986-900d-6c8eff77da13';

    const realUser = {
      id: REAL_USER_ID,
      weeklyLimit: 3,
      defaultSchedule: [{ day: 'Monday', time: '09:00' }],
      isActive: true,
    };

    beforeEach(() => {
      // Auth must return the real user id so the 403 guard passes.
      // This MUST run after the outer beforeEach (which sets mockMemberUser),
      // so we call mockImplementation here to override it for these tests.
      mockRequireAuth.mockImplementation((req: any, _ctx: any, h: any) =>
        h(req, _ctx, { user_id: REAL_USER_ID, role: 'member' })
      );
      // Ensure the outer default mockGetItem (weeklySlots stub) does not interfere
      mockGetItem.mockReset();
      mockExecuteQuery.mockReset();
    });

    // Week Apr 13–19: default Mon (2026-04-13|09:00) = 1 slot
    // + 2 extra enroll movements = 3 total = limit
    it('should block enroll when 3 slots are already active in the week of Apr 13', async () => {
      mockGetItem.mockResolvedValueOnce(realUser);             // validateWeeklyLimit: user

      mockExecuteQuery.mockResolvedValueOnce([                 // weekMovements for Apr 13–19
        { userId: realUser.id, movementType: 'enroll', fromSlot: '2026-04-14|18:00', createdAt: '2026-04-10T10:00:00Z' },
        { userId: realUser.id, movementType: 'enroll', fromSlot: '2026-04-16|09:00', createdAt: '2026-04-10T10:01:00Z' },
      ]);
      // active slots:
      //   defaultSchedule Mon 2026-04-13|09:00 → +1 (no cancel movement)
      //   extra enroll 2026-04-14|18:00        → +1
      //   extra enroll 2026-04-16|09:00        → +1
      // total = 3 >= weeklyLimit 3 → blocked

      const response = await handler(makeRequest({
        body: {
          userId: realUser.id,
          movementType: 'enroll',
          fromSlot: '2026-04-15|09:00', // Wednesday — trying to add a 4th
        },
      }), ctx);

      expect(response.status).toBe(409);
      expect(parseBody(response).error).toBe('WEEKLY_BOOKING_LIMIT_REACHED');
      expect(mockCreateItem).not.toHaveBeenCalled();
    });

    // Same week but only 1 extra enroll movement → total 2 < 3 → allowed
    it('should allow enroll when only 2 slots are active in the week of Apr 13', async () => {
      mockGetItem
        .mockResolvedValueOnce(realUser)                       // validateWeeklyLimit: user
        .mockResolvedValueOnce({
          id: 'weeklySlots',
          defaultCapacity: 7,
          availableSlots: { wednesday: ['09:00'] },
        });                                                     // validateSlotAvailability: weeklySlots

      mockExecuteQuery
        .mockResolvedValueOnce([                               // weekMovements for Apr 13–19
          { userId: realUser.id, movementType: 'enroll', fromSlot: '2026-04-14|18:00', createdAt: '2026-04-10T10:00:00Z' },
        ])
        // active slots:
        //   defaultSchedule Mon 2026-04-13|09:00 → +1
        //   extra enroll 2026-04-14|18:00        → +1
        // total = 2 < 3 → allow
        .mockResolvedValueOnce([])                             // exceptions
        .mockResolvedValueOnce([])                             // activeUsers
        .mockResolvedValueOnce([]);                            // cancellations

      const response = await handler(makeRequest({
        body: {
          userId: realUser.id,
          movementType: 'enroll',
          fromSlot: '2026-04-15|09:00', // Wednesday
        },
      }), ctx);

      expect(response.status).toBe(201);
      expect(parseBody(response).data.fromSlot).toBe('2026-04-15|09:00');
    });

    // Default Monday was cancelled this week → only the 2 extra enrolls count → total 2 < 3 → allowed
    it('should allow enroll when default Monday slot was cancelled and only 2 enrolls exist', async () => {
      mockGetItem
        .mockResolvedValueOnce(realUser)
        .mockResolvedValueOnce({
          id: 'weeklySlots',
          defaultCapacity: 7,
          availableSlots: { wednesday: ['09:00'] },
        });

      mockExecuteQuery
        .mockResolvedValueOnce([                               // weekMovements
          { userId: realUser.id, movementType: 'cancel', fromSlot: '2026-04-13|09:00', createdAt: '2026-04-10T09:00:00Z' },
          { userId: realUser.id, movementType: 'enroll', fromSlot: '2026-04-14|18:00', createdAt: '2026-04-10T10:00:00Z' },
          { userId: realUser.id, movementType: 'enroll', fromSlot: '2026-04-16|09:00', createdAt: '2026-04-10T10:01:00Z' },
        ])
        // active slots:
        //   defaultSchedule Mon 2026-04-13|09:00 → cancelled → skip
        //   extra enroll 2026-04-14|18:00        → +1
        //   extra enroll 2026-04-16|09:00        → +1
        // total = 2 < 3 → allow
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      const response = await handler(makeRequest({
        body: {
          userId: realUser.id,
          movementType: 'enroll',
          fromSlot: '2026-04-15|09:00',
        },
      }), ctx);

      expect(response.status).toBe(201);
    });
  });
});
