/**
 * @openapi
 * /users/me/upcoming-bookings:
 *   get:
 *     tags: [Bookings]
 *     summary: Get upcoming bookings for the current user
 *     description: Returns bookings for the next 7 days starting from fromDate (or today).
 *     parameters:
 *       - in: query
 *         name: fromDate
 *         schema:
 *           type: string
 *           format: date
 *           example: "2025-01-20"
 *         description: Start date in YYYY-MM-DD format (defaults to today)
 *     responses:
 *       200:
 *         description: List of upcoming bookings
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { CosmosDBService } from '../../shared/cosmosDbService';
import { requireAuth } from '../../shared/authMiddleware';
import { createSuccessResponse, createErrorResponse } from '../../shared/responses';

interface UserScheduleEntry {
  day: string;
  time: string;
}

interface UserRecord extends Record<string, unknown> {
  userId: string;
  defaultSchedule?: UserScheduleEntry[];
}

interface UserMovementRecord extends Record<string, unknown> {
  userId: string;
  movementType: string;
  fromSlot: string;
  createdAt?: string;
}

interface ExceptionRecord extends Record<string, unknown> {
  date: string;
  exceptionType: string;
  timeSlots?: string[];
}

interface UpcomingBooking {
  date: string;
  slotKey: string;
  time: string;
  movementType: string | null;
}

function isNotFoundError(error: unknown): boolean {
  return error instanceof Error && /not found|404/i.test(error.message);
}

const WEEKDAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

function isValidDateParam(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function parseDate(date: string): Date {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function addDays(date: string, days: number): string {
  const nextDate = parseDate(date);
  nextDate.setUTCDate(nextDate.getUTCDate() + days);
  return nextDate.toISOString().slice(0, 10);
}

function isDateWithinRange(date: string, startDate: string, endDate: string): boolean {
  return date >= startDate && date <= endDate;
}

function getWeekdayName(date: string): string {
  return WEEKDAY_NAMES[parseDate(date).getUTCDay()];
}

function normalizeDayName(value: string): string {
  return value.trim().toLowerCase();
}

function isValidTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function normalizeStartDate(fromDate: string | null, now: Date): string {
  const today = now.toISOString().slice(0, 10);
  if (!fromDate || fromDate < today) {
    return today;
  }

  return fromDate;
}

function isPastSlot(date: string, time: string, now: Date): boolean {
  const today = now.toISOString().slice(0, 10);
  const currentTime = now.toISOString().slice(11, 16);

  if (date < today) {
    return true;
  }

  return date === today && time <= currentTime;
}

function buildSlotKey(date: string, time: string): string {
  return `${date}|${time}`;
}

function parseFromSlot(fromSlot: string): { date: string; time: string } | null {
  const [date, time] = fromSlot.split('|');
  if (!date || !time || !isValidDateParam(date) || !isValidTime(time)) {
    return null;
  }

  return { date, time };
}

function getUpcomingDefaultBookings(
  defaultSchedule: unknown,
  startDate: string,
  endDate: string,
  now: Date,
  cancelledDates: ReadonlySet<string>,
  cancelledSlotKeys: ReadonlySet<string>
): UpcomingBooking[] {
  if (!Array.isArray(defaultSchedule)) {
    return [];
  }

  const normalizedSchedule = defaultSchedule
    .filter((entry): entry is UserScheduleEntry => {
      return typeof entry === 'object'
        && entry !== null
        && typeof (entry as Record<string, unknown>)['day'] === 'string'
        && typeof (entry as Record<string, unknown>)['time'] === 'string'
        && isValidTime((entry as Record<string, unknown>)['time'] as string);
    })
    .map((entry) => ({
      day: normalizeDayName(entry.day),
      time: entry.time,
    }));

  const bookings: UpcomingBooking[] = [];
  for (let offset = 0; ; offset += 1) {
    const currentDate = addDays(startDate, offset);
    if (!isDateWithinRange(currentDate, startDate, endDate)) {
      break;
    }

    const weekdayName = getWeekdayName(currentDate);
    const matchingEntries = normalizedSchedule.filter((entry) => entry.day === weekdayName);

    for (const entry of matchingEntries) {
      if (isPastSlot(currentDate, entry.time, now)) {
        continue;
      }

      const slotKey = buildSlotKey(currentDate, entry.time);
      bookings.push({
        date: currentDate,
        slotKey,
        time: entry.time,
        movementType: (cancelledDates.has(currentDate) || cancelledSlotKeys.has(slotKey)) ? 'cancel' : 'enroll',
      });
    }
  }

  return bookings.sort((left, right) => left.slotKey.localeCompare(right.slotKey));
}

function mergeBookings(defaultBookings: UpcomingBooking[], movements: UserMovementRecord[]): UpcomingBooking[] {
  const merged = new Map<string, UpcomingBooking>();

  for (const booking of defaultBookings) {
    merged.set(booking.slotKey, booking);
  }

  const latestMovementBySlot = new Map<string, UserMovementRecord>();
  for (const movement of movements) {
    const parsedSlot = parseFromSlot(movement.fromSlot);
    if (!parsedSlot) {
      continue;
    }

    const slotKey = buildSlotKey(parsedSlot.date, parsedSlot.time);
    const existing = latestMovementBySlot.get(slotKey);
    if (!existing || (movement.createdAt ?? '') > (existing.createdAt ?? '')) {
      latestMovementBySlot.set(slotKey, movement);
    }
  }

  for (const movement of latestMovementBySlot.values()) {
    const parsedSlot = parseFromSlot(movement.fromSlot);
    if (!parsedSlot) {
      continue;
    }

    const slotKey = buildSlotKey(parsedSlot.date, parsedSlot.time);
    const existing = merged.get(slotKey);

    merged.set(slotKey, {
      ...(existing ?? {}),
      date: parsedSlot.date,
      slotKey,
      time: parsedSlot.time,
      movementType: movement.movementType,
    });
  }

  return Array.from(merged.values()).sort((left, right) => {
    const dateCompare = left.date.localeCompare(right.date);
    if (dateCompare !== 0) {
      return dateCompare;
    }

    return left.time.localeCompare(right.time);
  });
}

function applyCancelledExceptionStatus(bookings: UpcomingBooking[], cancelledDates: ReadonlySet<string>, cancelledSlotKeys: ReadonlySet<string>): UpcomingBooking[] {
  if (cancelledDates.size === 0 && cancelledSlotKeys.size === 0) {
    return bookings;
  }

  return bookings.map((booking) => {
    if (!cancelledDates.has(booking.date) && !cancelledSlotKeys.has(booking.slotKey)) {
      return booking;
    }

    return {
      ...booking,
      movementType: 'cancel',
    };
  });
}

async function getUpcomingBookings(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  return requireAuth(request, context, async (req, ctx, userInfo) => {
    const origin = req.headers.get('origin');
    const fromDate = req.query.get('fromDate');

    if (fromDate && !isValidDateParam(fromDate)) {
      return createErrorResponse('fromDate debe tener el formato YYYY-MM-DD', 400, null, origin);
    }

    const now = new Date();
    const startDate = normalizeStartDate(fromDate, now);
    const endDate = addDays(startDate, 6);
    const userId = userInfo.user_id;

    ctx.log(`GET /api/users/me/upcoming-bookings - userId: ${userId} - fromDate: ${startDate}`);

    try {
      const usersContainer = CosmosDBService.getUsersContainer();
      let user: UserRecord;
      try {
        user = await CosmosDBService.getItem<UserRecord>(usersContainer, userId, userId);
      } catch (error) {
        if (isNotFoundError(error)) {
          return createErrorResponse('Usuario no encontrado', 404, null, origin);
        }

        throw error;
      }

      const movementsContainer = CosmosDBService.getUserMovementsContainer();
      const movements = await CosmosDBService.executeQuery<UserMovementRecord>(
        movementsContainer,
        [
          'SELECT c.userId, c.movementType, c.fromSlot, c.createdAt',
          'FROM c',
          'WHERE c.userId = @user_id',
          'AND SUBSTRING(c.fromSlot, 0, 10) >= @start_date',
          'AND SUBSTRING(c.fromSlot, 0, 10) <= @end_date',
        ].join(' '),
        [
          { name: '@user_id', value: userId },
          { name: '@start_date', value: startDate },
          { name: '@end_date', value: endDate },
        ]
      );

      //TODO: REVISAR ESTO DADO QUE POR AHI NO ES NECESARIO HACER UN GET, DADO QUE CADA VEZ QUE CARGO UNA EXCEPCION DE CANCELACION, PODRIA CREAR UN MOVIMIENTO DE CANCELACION ASOCIADO A ESA FECHA, Y ASI SIMPLEMENTE CONSULTAR LOS MOVIMIENTOS PARA SABER SI UNA FECHA ESTA CANCELADA O NO, EN VEZ DE TENER QUE HACER UNA CONSULTA SEPARADA A LAS EXCEPCIONES
      // PUEDO CARGAR UN USERMOVEMENTS PARA LOS USUARIOS DE ESE DIA. 
      const exceptionsContainer = CosmosDBService.getExceptionsContainer();
      const cancelledExceptions = await CosmosDBService.executeQuery<ExceptionRecord>(
        exceptionsContainer,
        [
          'SELECT c.date, c.exceptionType, c.timeSlots',
          'FROM c',
          'WHERE c.date >= @start_date',
          'AND c.date <= @end_date',
          'AND c.exceptionType = @exception_type',
        ].join(' '),
        [
          { name: '@start_date', value: startDate },
          { name: '@end_date', value: endDate },
          { name: '@exception_type', value: 'cancel' },
        ]
      );

      const cancelledDates = new Set<string>();
      const cancelledSlotKeys = new Set<string>();
      for (const exception of cancelledExceptions) {
        const { date, timeSlots } = exception;
        if (!isValidDateParam(date)) {
          continue;
        }

        if (!timeSlots || timeSlots.length === 0) {
          cancelledDates.add(date);
        } else {
          for (const time of timeSlots) {
            if (typeof time === 'string' && isValidTime(time)) {
              cancelledSlotKeys.add(buildSlotKey(date, time));
            }
          }
        }
      }

      const defaultBookings = getUpcomingDefaultBookings(user.defaultSchedule, startDate, endDate, now, cancelledDates, cancelledSlotKeys);

      const mergedBookings = mergeBookings(defaultBookings, movements);
      const bookingsWithExceptionStatus = applyCancelledExceptionStatus(mergedBookings, cancelledDates, cancelledSlotKeys);
      return createSuccessResponse(bookingsWithExceptionStatus, 200, origin);
    } catch (error) {
      ctx.error('Error retrieving upcoming bookings:', error);
      return createErrorResponse('Error al obtener las próximas reservas', 500, null, origin);
    }
  });
}

app.http('GetUpcomingBookings', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'users/me/upcoming-bookings',
  handler: getUpcomingBookings,
});