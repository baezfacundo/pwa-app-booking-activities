/**
 * @openapi
 * /user-movements:
 *   post:
 *     tags: [User Movements]
 *     summary: Create a user movement (enroll or cancel a slot)
 *     description: Records an enroll or cancel action for a specific time slot. Validates weekly limit and slot capacity for enroll.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateMovementRequest'
 *     responses:
 *       201:
 *         description: Movement created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       409:
 *         $ref: '#/components/responses/Conflict'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { v4 as uuidv4 } from 'uuid';
import { requireAuth } from '../../shared/authMiddleware';
import { CosmosDBService } from '../../shared/cosmosDbService';
import { createSuccessResponse, createErrorResponse } from '../../shared/responses';
import { sanitizeString } from '../../shared/validation';
import { BusinessErrors } from '../../shared/businessErrors';

const ALLOWED_MOVEMENT_TYPES = new Set(['enroll', 'cancel']);

function isValidFromSlot(value: string): boolean {
  const match = value.match(/^(\d{4}-\d{2}-\d{2})\|([01]\d|2[0-3]):[0-5]\d$/);
  if (!match) {
    return false;
  }

  const parsedDate = new Date(`${match[1]}T00:00:00.000Z`);
  return !Number.isNaN(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === match[1];
}

function isConflictError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const candidate = error as { statusCode?: number; code?: number | string };
  return candidate.statusCode === 409 || candidate.code === 409 || candidate.code === '409';
}

type DayId = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';

type ScheduleItem = {
  day?: unknown;
  time?: unknown;
};

type UserRecord = Record<string, unknown> & {
  id: string;
  isActive?: boolean;
  weeklyLimit?: number;
  defaultSchedule?: ScheduleItem[];
};

type UserMovementRecord = Record<string, unknown> & {
  userId: string;
  movementType: string;
  fromSlot: string;
  createdAt?: string;
};

type ExceptionRecord = Record<string, unknown> & {
  date: string;
  exceptionType: string;
  timeSlots?: unknown;
};

type WeeklySlotsDocument = Record<string, unknown> & {
  defaultCapacity?: unknown;
  availableSlots?: Record<string, string[]>;
};

const DAY_ORDER: DayId[] = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const DAY_ID_BY_NORMALIZED_VALUE: Record<string, DayId> = {
  monday: 'monday',
  lunes: 'monday',
  tuesday: 'tuesday',
  martes: 'tuesday',
  wednesday: 'wednesday',
  miercoles: 'wednesday',
  miércoles: 'wednesday',
  thursday: 'thursday',
  jueves: 'thursday',
  friday: 'friday',
  viernes: 'friday',
  saturday: 'saturday',
  sabado: 'saturday',
  sábado: 'saturday',
  sunday: 'sunday',
  domingo: 'sunday',
};
const DEFAULT_SLOT_CAPACITY = 7;
const SLOT_CAPACITY_EXEMPT_MOVEMENT_TYPES = new Set(['cancel']);

function parseLocalIsoDate(dateString: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString);

  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const localDate = new Date(year, month - 1, day);

  return Number.isNaN(localDate.getTime()) ? null : localDate;
}

function parseFromSlot(fromSlot: string): { date: string; time: string; dayId: DayId } | null {
  const [date, time] = fromSlot.split('|');
  const parsedDate = parseLocalIsoDate(date);

  if (!parsedDate || !/^\d{2}:\d{2}$/.test(time ?? '')) {
    return null;
  }

  return {
    date,
    time,
    dayId: DAY_ORDER[parsedDate.getDay()],
  };
}

function normalizeDayId(day: unknown): DayId | null {
  if (typeof day !== 'string') {
    return null;
  }

  return DAY_ID_BY_NORMALIZED_VALUE[day.trim().toLowerCase()] ?? null;
}

function normalizeScheduleEntries(defaultSchedule: unknown): Array<{ dayId: DayId; time: string }> {
  if (!Array.isArray(defaultSchedule)) {
    return [];
  }

  return defaultSchedule.flatMap((item) => {
    const scheduleItem = item as ScheduleItem;
    const dayId = normalizeDayId(scheduleItem.day);
    const time = typeof scheduleItem.time === 'string' ? scheduleItem.time.trim() : '';

    if (!dayId || !time) {
      return [];
    }

    return [{ dayId, time }];
  });
}

function normalizeTimeSlots(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return Array.from(new Set(value.flatMap((entry) => {
    if (typeof entry !== 'string') {
      return [];
    }

    const normalizedTime = entry.trim();
    return normalizedTime ? [normalizedTime] : [];
  })));
}

function normalizeDefaultCapacity(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
    ? value
    : DEFAULT_SLOT_CAPACITY;
}

function shouldValidateSlotCapacity(movementType: string): boolean {
  return !SLOT_CAPACITY_EXEMPT_MOVEMENT_TYPES.has(movementType);
}

function exceptionCancelsSlot(exceptions: ExceptionRecord[], time: string): boolean {
  return exceptions.some((exception) => {
    if (exception.exceptionType !== 'cancel') {
      return false;
    }

    const cancelledTimes = normalizeTimeSlots(exception.timeSlots);
    return cancelledTimes.length === 0 || cancelledTimes.includes(time);
  });
}

function formatLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getWeekDateRangeForDate(date: Date): { weekStart: string; weekEnd: string } {
  const dayOfWeek = date.getDay();
  const daysToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(date);
  monday.setDate(date.getDate() + daysToMonday);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return {
    weekStart: formatLocalIsoDate(monday),
    weekEnd: formatLocalIsoDate(sunday),
  };
}

async function validateWeeklyLimit(userId: string, fromSlot: string, ctx: InvocationContext): Promise<string | null> {
  const usersContainer = CosmosDBService.getUsersContainer();
  const user = await CosmosDBService.getItem<UserRecord>(usersContainer, userId, userId);
  const weeklyLimit = typeof user.weeklyLimit === 'number' ? user.weeklyLimit : 0;

  ctx.log(`validateWeeklyLimit: userId=${userId} weeklyLimit=${weeklyLimit}`);

  if (weeklyLimit === 0) {
    return BusinessErrors.WEEKLY_LIMIT_NOT_DEFINED.code;
  }

  const slotDate = parseLocalIsoDate(fromSlot.split('|')[0]);
  if (!slotDate) {
    return null;
  }
  const { weekStart, weekEnd } = getWeekDateRangeForDate(slotDate);
  const movementsContainer = CosmosDBService.getUserMovementsContainer();
  const weekMovements = await CosmosDBService.executeQuery<UserMovementRecord>(
    movementsContainer,
    [
      'SELECT c.userId, c.movementType, c.fromSlot, c.createdAt FROM c',
      'WHERE c.userId = @user_id',
      'AND SUBSTRING(c.fromSlot, 0, 10) >= @week_start',
      'AND SUBSTRING(c.fromSlot, 0, 10) <= @week_end',
    ].join(' '),
    [
      { name: '@user_id', value: userId },
      { name: '@week_start', value: weekStart },
      { name: '@week_end', value: weekEnd },
    ]
  );

  // Resolve latest movement per slot (handles enroll → cancel → re-enroll sequences)
  const latestMovementBySlot = new Map<string, UserMovementRecord>();
  for (const movement of weekMovements) {
    const existing = latestMovementBySlot.get(movement.fromSlot);
    if (!existing || (movement.createdAt ?? '') > (existing.createdAt ?? '')) {
      latestMovementBySlot.set(movement.fromSlot, movement);
    }
  }

  // Build default schedule slots for the current week
  const scheduleEntries = normalizeScheduleEntries(user.defaultSchedule);
  const defaultSlots = new Set<string>();
  const weekStartDate = parseLocalIsoDate(weekStart);
  if (weekStartDate) {
    for (let dayOffset = 0; dayOffset <= 6; dayOffset++) {
      const date = new Date(weekStartDate);
      date.setDate(weekStartDate.getDate() + dayOffset);
      const dateStr = formatLocalIsoDate(date);
      const dayId = DAY_ORDER[date.getDay()];
      for (const entry of scheduleEntries) {
        if (entry.dayId === dayId) {
          defaultSlots.add(`${dateStr}|${entry.time}`);
        }
      }
    }
  }

  let activeCount = 0;

  // Count default schedule slots not cancelled this week
  for (const slotKey of defaultSlots) {
    const latestMovement = latestMovementBySlot.get(slotKey);
    if (!latestMovement || latestMovement.movementType !== 'cancel') {
      activeCount += 1;
    }
  }

  // Count extra enroll movements this week not in the default schedule
  for (const [slotKey, movement] of latestMovementBySlot.entries()) {
    if (!defaultSlots.has(slotKey) && movement.movementType === 'enroll') {
      activeCount += 1;
    }
  }

  ctx.log(`validateWeeklyLimit: activeCount=${activeCount} weeklyLimit=${weeklyLimit} week=${weekStart}/${weekEnd}`);

  if (activeCount >= weeklyLimit) {
    ctx.log(`Weekly booking limit has been reached for user ${userId}: activeCount=${activeCount} weeklyLimit=${weeklyLimit} week=${weekStart}/${weekEnd}`);
    return BusinessErrors.WEEKLY_BOOKING_LIMIT_REACHED.code;
  }

  return null;
}

async function validateSlotAvailabilityAndCapacity(userId: string, fromSlot: string): Promise<string | null> {
  const parsedSlot = parseFromSlot(fromSlot);

  if (!parsedSlot) {
    return BusinessErrors.INVALID_SLOT_FORMAT.code;
  }

  const settingsContainer = CosmosDBService.getSettingsContainer();
  const weeklySlots = await CosmosDBService.getItem<WeeklySlotsDocument>(settingsContainer, 'weeklySlots', 'weeklySlots');
  const defaultCapacity = normalizeDefaultCapacity(weeklySlots.defaultCapacity);
  const configuredDaySlots = Array.isArray(weeklySlots.availableSlots?.[parsedSlot.dayId])
    ? weeklySlots.availableSlots?.[parsedSlot.dayId] ?? []
    : [];

  if (!configuredDaySlots.includes(parsedSlot.time)) {
    return BusinessErrors.SLOT_NOT_AVAILABLE.code;
  }

  const exceptionsContainer = CosmosDBService.getExceptionsContainer();
  const exceptions = await CosmosDBService.executeQuery<ExceptionRecord>(
    exceptionsContainer,
    'SELECT * FROM c WHERE c.exceptionType = @exception_type AND c.date = @date',
    [
      { name: '@exception_type', value: 'cancel' },
      { name: '@date', value: parsedSlot.date },
    ]
  );

  if (exceptionCancelsSlot(exceptions, parsedSlot.time)) {
    return BusinessErrors.SLOT_NOT_AVAILABLE.code;
  }

  const usersContainer = CosmosDBService.getUsersContainer();
  const activeUsers = await CosmosDBService.executeQuery<UserRecord>(
    usersContainer,
    'SELECT c.id, c.defaultSchedule, c.isActive FROM c WHERE c.isActive = true'
  );

  const userMovementsContainer = CosmosDBService.getUserMovementsContainer();
  const slotMovements = await CosmosDBService.executeQuery<(UserMovementRecord & { _ts?: number })>(
    userMovementsContainer,
    'SELECT c.userId, c.movementType, c.fromSlot, c._ts FROM c WHERE c.fromSlot = @from_slot AND (c.movementType = @enroll_type OR c.movementType = @cancel_type)',
    [
      { name: '@from_slot', value: fromSlot },
      { name: '@enroll_type', value: 'enroll' },
      { name: '@cancel_type', value: 'cancel' },
    ]
  );

  const latestMovementByUserId = new Map<string, { movementType: string; ts: number }>();
  for (const movement of slotMovements) {
    const movementTimestamp = typeof movement._ts === 'number' ? movement._ts : 0;
    const existingMovement = latestMovementByUserId.get(movement.userId);

    if (!existingMovement || movementTimestamp >= existingMovement.ts) {
      latestMovementByUserId.set(movement.userId, {
        movementType: movement.movementType,
        ts: movementTimestamp,
      });
    }
  }

  let confirmedBookingsForSlot = 0;

  for (const activeUser of activeUsers) {
    const hasDefaultBookingForSlot = normalizeScheduleEntries(activeUser.defaultSchedule)
      .some((scheduleEntry) => scheduleEntry.dayId === parsedSlot.dayId && scheduleEntry.time === parsedSlot.time);
    const latestMovement = latestMovementByUserId.get(activeUser.id);

    const hasBookingForSlot = latestMovement
      ? latestMovement.movementType === 'enroll'
      : hasDefaultBookingForSlot;

    if (!hasBookingForSlot) {
      continue;
    }

    if (activeUser.id === userId) {
      return BusinessErrors.BOOKING_ALREADY_EXISTS.code;
    }

    confirmedBookingsForSlot += 1;
  }

  if (confirmedBookingsForSlot >= defaultCapacity) {
    return BusinessErrors.SLOT_FULL.code;
  }

  return null;
}

async function createUserMovement(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  return requireAuth(request, context, async (req, ctx, userInfo) => {
    const origin = req.headers.get('origin');
    ctx.log('POST /api/user-movements');

    let body: Record<string, unknown>;
    try {
      body = await req.json() as Record<string, unknown>;
    } catch {
      return createErrorResponse('Formato JSON inválido', 400, null, origin);
    }

    const userId = sanitizeString(body['userId'], 50);
    const movementType = sanitizeString(body['movementType'], 20).toLowerCase();
    const fromSlot = sanitizeString(body['fromSlot'], 30);

    const errors: string[] = [];
    if (!userId) errors.push('userId es obligatorio');
    if (!movementType) errors.push('movementType es obligatorio');
    if (!fromSlot) errors.push('fromSlot es obligatorio');

    if (movementType && !ALLOWED_MOVEMENT_TYPES.has(movementType)) {
      errors.push("movementType debe ser uno de: enroll, cancel");
    }

    if (fromSlot && !isValidFromSlot(fromSlot)) {
      errors.push("fromSlot debe tener el formato 'YYYY-MM-DD|HH:MM'");
    }

    if (errors.length) {
      return createErrorResponse('Error de validación', 400, errors, origin);
    }

    if (userInfo.user_id !== userId && userInfo.role !== 'admin') {
      return createErrorResponse('Acceso denegado', 403, 'Solo puedes crear movimientos para ti mismo', origin);
    }

    if (movementType === 'enroll') {
      try {
        const weeklyLimitError = await validateWeeklyLimit(userId, fromSlot, ctx);
        if (weeklyLimitError) {
          return createErrorResponse(weeklyLimitError, 409, null, origin);
        }
      } catch (error) {
        ctx.error('Error validating weekly limit:', error);
        return createErrorResponse('Error al validar el límite semanal', 500, null, origin);
      }
    }

    if (shouldValidateSlotCapacity(movementType)) {
      try {
        const slotValidationError = await validateSlotAvailabilityAndCapacity(userId, fromSlot);

        if (slotValidationError) {
          return createErrorResponse(slotValidationError, 409, null, origin);
        }
      } catch (error) {
        ctx.error('Error validating slot availability:', error);
        return createErrorResponse('Error al validar la disponibilidad del horario', 500, null, origin);
      }
    }

    try {
      const movementId = fromSlot;
      const newMovement = {
        id: movementId,
        userId,
        movementType,
        fromSlot,
        createdAt: new Date().toISOString(),
      };

      const container = CosmosDBService.getUserMovementsContainer();
      const created = await CosmosDBService.createItem(container, newMovement);

      ctx.log(`Created user movement ${movementId}`);

      if (movementType === 'cancel') {
        try {
          const notificationsContainer = CosmosDBService.getNotificationsContainer();          
          const [slotDate, slotTime] = fromSlot.split('|');
          await CosmosDBService.createItem(notificationsContainer, {
            id: uuidv4(),
            date: formatLocalIsoDate(new Date()),
            message: `Se liberó un cupo para ${slotDate} a las ${slotTime}.`,
            createdAt: new Date().toISOString(),
            type: 'cancel',
            createdBy: userId,
          });
        } catch (notifError) {
          ctx.error('Error creating cancel notification:', notifError);
        }
      }

      return createSuccessResponse(created, 201, origin);
    } catch (error) {
      if (isConflictError(error)) {
        return createErrorResponse('Ya existe un movimiento de usuario para este usuario y horario', 409, null, origin);
      }

      ctx.error('Error creating user movement:', error);
      return createErrorResponse('Error al crear el movimiento de usuario', 500, null, origin);
    }
  });
}

app.http('CreateUserMovement', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'user-movements',
  handler: createUserMovement,
});
