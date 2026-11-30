/**
 * @openapi
 * /users/me/bookings:
 *   get:
 *     tags: [Bookings]
 *     summary: Get bookings for the current user
 *     description: Returns confirmed, completed and cancelled bookings for a given month.
 *     parameters:
 *       - in: query
 *         name: month
 *         schema:
 *           type: string
 *           example: "2025-01"
 *         description: Month in YYYY-MM format (defaults to current month)
 *     responses:
 *       200:
 *         description: List of bookings for the month
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { requireAuth } from '../../shared/authMiddleware';
import { CosmosDBService } from '../../shared/cosmosDbService';
import { createSuccessResponse, createErrorResponse } from '../../shared/responses';

type DayId = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';

type UserBooking = {
  id: string;
  day: string;
  time: string;
  date: string;
  status: 'confirmed' | 'completed' | 'cancelled';
};

type ScheduleItem = {
  day?: unknown;
  time?: unknown;
};

type UserRecord = Record<string, unknown> & {
  id: string;
  defaultSchedule?: ScheduleItem[];
};

type UserMovementRecord = Record<string, unknown> & {
  id: string;
  userId: string;
  movementType: string;
  fromSlot: string;
};

type ExceptionRecord = Record<string, unknown> & {
  id: string;
  date: string;
  exceptionType: string;
  reason?: string;
  timeSlots?: unknown;
};

type NormalizedScheduleItem = {
  dayId: DayId;
  time: string;
};

function isCancelledMovementType(value: string | null | undefined): boolean {
  return value === 'cancel';
}

const DAY_NAME_BY_ID: Record<DayId, string> = {
  monday: 'Lunes',
  tuesday: 'Martes',
  wednesday: 'Miércoles',
  thursday: 'Jueves',
  friday: 'Viernes',
  saturday: 'Sábado',
  sunday: 'Domingo',
};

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

const DAY_ORDER: DayId[] = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

function formatDateAsLocalIso(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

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

function normalizeDayId(day: unknown): DayId | null {
  if (typeof day !== 'string') {
    return null;
  }

  const normalized = day.trim().toLowerCase();
  return DAY_ID_BY_NORMALIZED_VALUE[normalized] ?? null;
}

function parseMonth(monthParam: string | null | undefined): { year: number; month: number } {
  const today = new Date();
  if (!monthParam) {
    return { year: today.getFullYear(), month: today.getMonth() + 1 };
  }
  const match = /^(\d{4})-(\d{2})$/.exec(monthParam);
  if (!match) {
    return { year: today.getFullYear(), month: today.getMonth() + 1 };
  }
  return { year: Number(match[1]), month: Number(match[2]) };
}

function getDatesInMonthForDayId(year: number, month: number, dayId: DayId): string[] {
  const targetDayIndex = DAY_ORDER.indexOf(dayId);
  const dates: string[] = [];
  const daysInMonth = new Date(year, month, 0).getDate();

  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(year, month - 1, d);
    if (date.getDay() === targetDayIndex) {
      dates.push(formatDateAsLocalIso(date));
    }
  }
  return dates;
}

function normalizeTimeSlots(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return Array.from(new Set(value.flatMap((entry) => {
    if (typeof entry !== 'string') {
      return [];
    }

    const normalized = entry.trim();
    return normalized ? [normalized] : [];
  }))).sort();
}

function normalizeScheduleEntries(defaultSchedule: unknown): NormalizedScheduleItem[] {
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

function buildScheduledBookingsForMonth(
  scheduleEntries: NormalizedScheduleItem[],
  year: number,
  month: number
): UserBooking[] {
  const now = new Date();
  const today = formatDateAsLocalIso(now);
  const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const bookings: UserBooking[] = [];

  scheduleEntries.forEach((entry, index) => {
    const dates = getDatesInMonthForDayId(year, month, entry.dayId);
    dates.forEach((date) => {
      const isPast = date < today || (date === today && entry.time < currentTime);
      const status: UserBooking['status'] = isPast ? 'completed' : 'confirmed';
      bookings.push({
        id: `default-booking-${entry.dayId}-${entry.time}-${index}-${date}`,
        day: DAY_NAME_BY_ID[entry.dayId],
        time: entry.time,
        date,
        status,
      });
    });
  });

  return bookings;
}

function buildEnrolledBookingsFromMovements(movements: UserMovementRecord[]): UserBooking[] {
  const latestMovementBySlot = new Map<string, UserMovementRecord>();

  movements.forEach((movement) => {
    if (movement.movementType !== 'enroll') {
      return;
    }

    latestMovementBySlot.set(movement.fromSlot, movement);
  });

  const today = formatDateAsLocalIso(new Date());
  const now = new Date();
  const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  return Array.from(latestMovementBySlot.values()).flatMap((movement) => {
    const [date, time] = movement.fromSlot.split('|');
    const parsedDate = parseLocalIsoDate(date);

    if (!parsedDate || !time) {
      return [];
    }

    const dayId = DAY_ORDER[parsedDate.getDay()];
    const status: UserBooking['status'] = (date < today || (date === today && time < currentTime))
      ? 'completed'
      : 'confirmed';

    return [{
      id: movement.id,
      day: DAY_NAME_BY_ID[dayId],
      time,
      date,
      status,
    }];
  });
}

function buildCancelledBookingsFromMovements(movements: UserMovementRecord[]): UserBooking[] {
  const latestMovementBySlot = new Map<string, UserMovementRecord>();

  movements.forEach((movement) => {
    if (!isCancelledMovementType(movement.movementType)) {
      return;
    }

    latestMovementBySlot.set(movement.fromSlot, movement);
  });

  return Array.from(latestMovementBySlot.values()).flatMap((movement) => {
    const [date, time] = movement.fromSlot.split('|');
    const parsedDate = parseLocalIsoDate(date);

    if (!parsedDate || !time) {
      return [];
    }

    const dayId = DAY_ORDER[parsedDate.getDay()];

    return [{
      id: movement.id,
      day: DAY_NAME_BY_ID[dayId],
      time,
      date,
      status: 'cancelled' as const,
    }];
  });
}

function buildCancelledBookingsFromExceptions(
  scheduleEntries: NormalizedScheduleItem[],
  exceptions: ExceptionRecord[]
): UserBooking[] {
  return exceptions.flatMap((exception) => {
    if (exception.exceptionType !== 'cancel') {
      return [];
    }

    const parsedDate = parseLocalIsoDate(exception.date);

    if (!parsedDate) {
      return [];
    }

    const dayId = DAY_ORDER[parsedDate.getDay()];
    const scheduledTimesForDay = scheduleEntries
      .filter((entry) => entry.dayId === dayId)
      .map((entry) => entry.time);

    if (!scheduledTimesForDay.length) {
      return [];
    }

    const exceptionTimeSlots = normalizeTimeSlots(exception.timeSlots);
    const timesToCancel = exceptionTimeSlots.length
      ? scheduledTimesForDay.filter((time) => exceptionTimeSlots.includes(time))
      : scheduledTimesForDay;

    return timesToCancel.map((time) => ({
      id: `${exception.id}:${time}`,
      day: DAY_NAME_BY_ID[dayId],
      time,
      date: exception.date,
      status: 'cancelled' as const,
    }));
  });
}

function sortBookings(bookings: UserBooking[]): UserBooking[] {
  return [...bookings].sort((left, right) => {
    const leftKey = `${left.date}|${left.time}|${left.status}`;
    const rightKey = `${right.date}|${right.time}|${right.status}`;
    return leftKey.localeCompare(rightKey);
  });
}

async function getUserBookings(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  return requireAuth(request, context, async (req, ctx, userInfo) => {
    const origin = req.headers.get('origin');
    const id = userInfo.user_id;

    ctx.log(`GET /api/users/me/bookings - id: ${id}`);

    try {
      const monthParam = req.query.get('month');
      const { year, month } = parseMonth(monthParam);
      const monthPrefix = `${String(year)}-${String(month).padStart(2, '0')}`;

      const usersContainer = CosmosDBService.getUsersContainer();
      const users = await CosmosDBService.executeQuery<UserRecord>(
        usersContainer,
        'SELECT * FROM c WHERE c.id = @id',
        [{ name: '@id', value: id }]
      );

      if (!users.length) {
        return createErrorResponse('Usuario no encontrado', 404, null, origin);
      }

      const user = users[0];
      const scheduleEntries = normalizeScheduleEntries(user.defaultSchedule);
      const scheduledBookings = buildScheduledBookingsForMonth(scheduleEntries, year, month);

      const movementsContainer = CosmosDBService.getUserMovementsContainer();
      const movements = await CosmosDBService.executeQuery<UserMovementRecord>(
        movementsContainer,
        'SELECT * FROM c WHERE c.userId = @user_id AND STARTSWITH(c.fromSlot, @month_prefix)',
        [
          { name: '@user_id', value: id },
          { name: '@month_prefix', value: monthPrefix },
        ]
      );

      const exceptionsContainer = CosmosDBService.getExceptionsContainer();
      const cancelledExceptions = await CosmosDBService.executeQuery<ExceptionRecord>(
        exceptionsContainer,
        'SELECT * FROM c WHERE c.exceptionType = @exception_type AND STARTSWITH(c.date, @month_prefix)',
        [
          { name: '@exception_type', value: 'cancel' },
          { name: '@month_prefix', value: monthPrefix },
        ]
      );

      const cancelledBookings = new Map<string, UserBooking>();

      buildCancelledBookingsFromExceptions(scheduleEntries, cancelledExceptions).forEach((booking) => {
        cancelledBookings.set(`${booking.date}|${booking.time}`, booking);
      });

      buildCancelledBookingsFromMovements(movements).forEach((booking) => {
        cancelledBookings.set(`${booking.date}|${booking.time}`, booking);
      });

      const cancelledBookingsList = Array.from(cancelledBookings.values());
      const cancelledSlots = new Set(cancelledBookingsList.map((booking) => `${booking.date}|${booking.time}`));
      const effectiveScheduledBookings = scheduledBookings.filter((booking) => !cancelledSlots.has(`${booking.date}|${booking.time}`));

      const scheduledSlotKeys = new Set(effectiveScheduledBookings.map((b) => `${b.date}|${b.time}`));
      const enrolledBookings = buildEnrolledBookingsFromMovements(movements).filter(
        (booking) => !cancelledSlots.has(`${booking.date}|${booking.time}`) &&
                     !scheduledSlotKeys.has(`${booking.date}|${booking.time}`)
      );

      const bookings = sortBookings([...effectiveScheduledBookings, ...cancelledBookingsList, ...enrolledBookings]);

      return createSuccessResponse(bookings, 200, origin);
    } catch (error) {
      ctx.error('Error retrieving user bookings:', error);
      return createErrorResponse('Error al obtener las reservas del usuario', 500, null, origin);
    }
  });
}

app.http('GetUserBookings', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'users/me/bookings',
  handler: getUserBookings,
});
