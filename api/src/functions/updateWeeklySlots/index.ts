/**
 * @openapi
 * /settings/weekly-slots:
 *   put:
 *     tags: [Settings]
 *     summary: Update weekly slot configuration
 *     description: Replaces available time slots per day. Requires admin role.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateWeeklySlotsRequest'
 *     responses:
 *       200:
 *         description: Weekly slots updated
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
 *       404:
 *         $ref: '#/components/responses/NotFound'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { requireAuth } from '../../shared/authMiddleware';
import { CosmosDBService } from '../../shared/cosmosDbService';
import { createErrorResponse, createSuccessResponse } from '../../shared/responses';

type WeeklySlotsDocument = Record<string, unknown> & {
  id: string;
  type: string;
  defaultCapacity: number;
  availableSlots: Record<string, string[]>;
};

type WeeklyRosterUser = {
  userId: string;
  [key: string]: unknown;
};

type WeeklyRosterSlotDocument = {
  id: string;
  dayOfWeek: string;
  capacity: number;
  users: WeeklyRosterUser[];
  totalUsers: number;
};

type UserDocument = { id: string } & Record<string, unknown>;

const VALID_DAY_IDS = new Set(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']);
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DEFAULT_SLOT_CAPACITY = 7;

function normalizeDefaultCapacity(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
    ? value
    : DEFAULT_SLOT_CAPACITY;
}

function normalizeAvailableSlots(value: unknown): Record<string, string[]> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }

  const normalizedSlots: Record<string, string[]> = {};

  for (const [dayId, times] of Object.entries(value as Record<string, unknown>)) {
    if (!VALID_DAY_IDS.has(dayId) || !Array.isArray(times)) {
      return null;
    }

    const normalizedTimes = Array.from(new Set(times.flatMap((time) => {
      if (typeof time !== 'string') {
        return [];
      }

      const normalizedTime = time.trim();
      return TIME_PATTERN.test(normalizedTime) ? [normalizedTime] : [];
    }))).sort();

    if (normalizedTimes.length !== times.length) {
      return null;
    }

    normalizedSlots[dayId] = normalizedTimes;
  }

  return normalizedSlots;
}

function isNotFoundError(error: unknown): boolean {
  return error instanceof Error && /not found|404/i.test(error.message);
}

async function syncWeeklyRosterSlots(
  oldSlots: Record<string, string[]>,
  newSlots: Record<string, string[]>,
  defaultCapacity: number,
  context: InvocationContext,
): Promise<void> {
  const rosterContainer = CosmosDBService.getWeeklyRosterContainer();

  // Delete roster docs for removed days (all their slots) and removed individual slots,
  // and clean up affected users' defaultSchedule for every removed slot.
  for (const [day, times] of Object.entries(oldSlots)) {
    const removedTimes = !newSlots[day] ? times : times.filter((t) => !newSlots[day].includes(t));

    // Map userId -> [{day, time}] pairs to remove from their defaultSchedule
    const userScheduleRemovals = new Map<string, Array<{ day: string; time: string }>>();

    for (const time of removedTimes) {
      const documentId = `${day}|${time}`;

      // Read the roster doc before deleting so we can collect affected users
      try {
        const doc = await CosmosDBService.getItem<WeeklyRosterSlotDocument>(rosterContainer, documentId, day);
        for (const u of doc.users) {
          if (u.userId) {
            const existing = userScheduleRemovals.get(u.userId) ?? [];
            existing.push({ day, time });
            userScheduleRemovals.set(u.userId, existing);
          }
        }
      } catch (readError) {
        if (!isNotFoundError(readError)) {
          context.error(`Failed to read weekly roster slot ${documentId}:`, readError);
        }
      }

      try {
        await CosmosDBService.deleteItem(rosterContainer, documentId, day);
        context.log(`Deleted weekly roster slot ${documentId}`);
      } catch (error) {
        if (!isNotFoundError(error)) {
          context.error(`Failed to delete weekly roster slot ${documentId}:`, error);
        }
      }
    }

    // Remove each {day, time} entry from the affected users' defaultSchedule
    if (userScheduleRemovals.size > 0) {
      const usersContainer = CosmosDBService.getUsersContainer();
      for (const [userId, removals] of userScheduleRemovals) {
        try {
          const user = await CosmosDBService.getItem<UserDocument>(usersContainer, userId, userId);
          const schedule = Array.isArray(user['defaultSchedule'])
            ? (user['defaultSchedule'] as Array<{ day: string; time: string }>)
            : [];
          const updatedSchedule = schedule.filter(
            (e) => !removals.some((r) => r.day === e.day && r.time === e.time)
          );
          await CosmosDBService.replaceItem(usersContainer, { ...user, defaultSchedule: updatedSchedule }, userId);
          context.log(`Removed ${removals.length} slot(s) from defaultSchedule of user ${userId}`);
        } catch (error) {
          if (!isNotFoundError(error)) {
            context.error(`Failed to update defaultSchedule for user ${userId}:`, error);
          }
        }
      }
    }
  }

  // Create roster docs for newly added slots
  for (const [day, times] of Object.entries(newSlots)) {
    const oldTimes = oldSlots[day] ?? [];
    const addedTimes = times.filter((t) => !oldTimes.includes(t));
    for (const time of addedTimes) {
      const documentId = `${day}|${time}`;
      const doc: WeeklyRosterSlotDocument = {
        id: documentId,
        dayOfWeek: day,
        capacity: defaultCapacity,
        users: [],
        totalUsers: 0,
      };
      try {
        await CosmosDBService.createItem(rosterContainer, doc);
        context.log(`Created weekly roster slot ${documentId}`);
      } catch (error) {
        context.error(`Failed to create weekly roster slot ${documentId}:`, error);
      }
    }
  }
}

async function updateWeeklySlots(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  return requireAuth(request, context, async (req, _ctx, userInfo) => {
    const origin = req.headers.get('origin');

    if (userInfo.role !== 'admin') {
      return createErrorResponse('Acceso denegado', 403, 'Solo los administradores pueden actualizar la configuración de horarios', origin);
    }

    let body: Record<string, unknown>;
    try {
      body = await req.json() as Record<string, unknown>;
    } catch {
      return createErrorResponse('Formato JSON inválido', 400, null, origin);
    }

    const availableSlots = normalizeAvailableSlots(body['availableSlots']);

    if (!availableSlots) {
      return createErrorResponse('availableSlots debe ser un objeto con IDs de día válidos y arreglos HH:MM', 400, null, origin);
    }

    try {
      const container = CosmosDBService.getSettingsContainer();
      const current = await CosmosDBService.getItem<WeeklySlotsDocument>(container, 'weeklySlots', 'weeklySlots');
      const resolvedCapacity = normalizeDefaultCapacity(current.defaultCapacity);
      const oldAvailableSlots = current.availableSlots ?? {};
      const updated = await CosmosDBService.replaceItem<WeeklySlotsDocument>(
        container,
        {
          ...current,
          id: 'weeklySlots',
          type: 'weeklySlots',
          defaultCapacity: resolvedCapacity,
          availableSlots,
        },
        'weeklySlots'
      );

      await syncWeeklyRosterSlots(oldAvailableSlots, availableSlots, resolvedCapacity, context);

      return createSuccessResponse(updated, 200, origin);
    } catch (error) {
      context.error('Error updating weekly slots:', error);

      if (error instanceof Error && error.message.includes('Item not found')) {
        return createErrorResponse('Configuración de horarios no encontrada', 404, null, origin);
      }

      return createErrorResponse('Error al actualizar la configuración de horarios', 500, null, origin);
    }
  });
}

app.http('UpdateWeeklySlots', {
  methods: ['PUT'],
  authLevel: 'anonymous',
  route: 'settings/weekly-slots',
  handler: updateWeeklySlots,
});