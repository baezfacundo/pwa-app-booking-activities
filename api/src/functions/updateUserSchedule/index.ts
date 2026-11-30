/**
 * @openapi
 * /users/{userId}/schedule:
 *   put:
 *     tags: [Users]
 *     summary: Update user weekly schedule
 *     description: Replaces the user's defaultSchedule. Own account or admin.
 *     parameters:
 *       - $ref: '#/components/parameters/UserId'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateScheduleRequest'
 *     responses:
 *       200:
 *         description: Schedule updated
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
import { createSuccessResponse, createErrorResponse } from '../../shared/responses';
import { PatchOperation } from '@azure/cosmos';

type ScheduleEntry = {
  day: string;
  time: string;
};

type WeeklyRosterUser = {
  userId: string;
  firstName: string;
  lastName: string;
  avatarUrl?: string;
  [key: string]: unknown;
};

type WeeklyRosterSlotDocument = Record<string, unknown> & {
  id: string;
  dayOfWeek: string;
  capacity: number;
  users: WeeklyRosterUser[];
  totalUsers: number;
};

const VALID_DAY_IDS = new Set(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']);
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

function normalizeScheduleEntry(rawEntry: unknown): ScheduleEntry | null {
  if (typeof rawEntry !== 'object' || rawEntry === null) {
    return null;
  }

  const entry = rawEntry as Record<string, unknown>;
  if (typeof entry['day'] !== 'string' || typeof entry['time'] !== 'string') {
    return null;
  }

  const day = entry['day'].trim().toLowerCase();
  const time = entry['time'].trim();

  if (!VALID_DAY_IDS.has(day) || !TIME_PATTERN.test(time)) {
    return null;
  }

  return { day, time };
}

function isNotFoundError(error: unknown): boolean {
  return error instanceof Error && /not found|404/i.test(error.message);
}

async function syncUserInWeeklyRoster(
  oldSchedule: ScheduleEntry[],
  newSchedule: ScheduleEntry[],
  userId: string,
  firstName: string,
  lastName: string,
  avatarUrl: string | undefined,
  ctx: InvocationContext,
): Promise<void> {
  const toKey = (e: ScheduleEntry) => `${e.day}|${e.time}`;
  const normalizedOldSchedule = oldSchedule
    .map((entry) => normalizeScheduleEntry(entry))
    .filter((entry): entry is ScheduleEntry => Boolean(entry));
  const normalizedNewSchedule = newSchedule
    .map((entry) => normalizeScheduleEntry(entry))
    .filter((entry): entry is ScheduleEntry => Boolean(entry));

  const newKeys = new Set(normalizedNewSchedule.map(toKey));

  const slotsToRemove = normalizedOldSchedule.filter((e) => !newKeys.has(toKey(e)));
  const slotsToEnsure = normalizedNewSchedule;

  const container = CosmosDBService.getWeeklyRosterContainer();

  for (const entry of slotsToRemove) {
    const documentId = toKey(entry);
    const partitionKey = entry.day;

    let doc: WeeklyRosterSlotDocument;
    try {
      doc = await CosmosDBService.getItem<WeeklyRosterSlotDocument>(container, documentId, partitionKey);
    } catch (error) {
      if (isNotFoundError(error)) {
        continue;
      }
      throw error;
    }

    const before = doc.users.length;
    doc.users = doc.users.filter((u) => u.userId !== userId);
    if (doc.users.length !== before) {
      doc.totalUsers = doc.users.length;
      await CosmosDBService.updateItem<WeeklyRosterSlotDocument>(container, documentId, partitionKey, [
        { op: 'set', path: '/users', value: doc.users },
        { op: 'set', path: '/totalUsers', value: doc.totalUsers },
      ]);
      ctx.log(`Removed user ${userId} from weekly roster slot ${documentId}`);
    }
  }

  for (const entry of slotsToEnsure) {
    const documentId = toKey(entry);
    const partitionKey = entry.day;

    let doc: WeeklyRosterSlotDocument;
    try {
      doc = await CosmosDBService.getItem<WeeklyRosterSlotDocument>(container, documentId, partitionKey);
    } catch (error) {
      if (isNotFoundError(error)) {
        throw new Error(`Weekly roster document not found: ${documentId}`);
      }

      throw error;
    }

    if (!Array.isArray(doc.users)) {
      doc.users = [];
    }

    if (doc.users.some((u) => u.userId === userId)) {
      continue;
    }

    const newUser: WeeklyRosterUser = { userId, firstName, lastName, ...(avatarUrl ? { avatarUrl } : {}) };
    doc.users = [...doc.users, newUser];
    doc.totalUsers = doc.users.length;
    await CosmosDBService.updateItem<WeeklyRosterSlotDocument>(container, documentId, partitionKey, [
      { op: 'set', path: '/users', value: doc.users },
      { op: 'set', path: '/totalUsers', value: doc.totalUsers },
    ]);
    ctx.log(`Added user ${userId} to weekly roster slot ${documentId}`);
  }
}

async function updateUserSchedule(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  return requireAuth(request, context, async (req, ctx, userInfo) => {
    const origin = req.headers.get('origin');
    const userId = req.params['userId'];

    if (!userId) {
      return createErrorResponse('El ID de usuario es obligatorio', 400, null, origin);
    }

    if (userInfo.user_id !== userId && userInfo.role !== 'admin') {
      return createErrorResponse('Acceso denegado', 403, 'Solo puedes actualizar tu propio horario', origin);
    }

    let body: Record<string, unknown>;
    try {
      body = await req.json() as Record<string, unknown>;
    } catch {
      return createErrorResponse('Formato JSON inválido', 400, null, origin);
    }

    if (!Array.isArray(body['defaultSchedule'])) {
      return createErrorResponse('defaultSchedule debe ser un arreglo', 400, null, origin);
    }

    const schedule = body['defaultSchedule'] as unknown[];
    const normalizedSchedule: ScheduleEntry[] = [];

    for (const entry of schedule) {
      const normalizedEntry = normalizeScheduleEntry(entry);
      if (!normalizedEntry) {
        return createErrorResponse(
          'Cada entrada del horario debe incluir un día válido (monday-sunday) y una hora (HH:MM)',
          400,
          null,
          origin,
        );
      }

      normalizedSchedule.push(normalizedEntry);
    }

    try {
      const container = CosmosDBService.getUsersContainer();
      let existingUser: Record<string, unknown>;
      try {
        existingUser = await CosmosDBService.getItem<Record<string, unknown>>(container, userId, userId);
      } catch (error) {
        if (isNotFoundError(error)) {
          return createErrorResponse('Usuario no encontrado', 404, null, origin);
        }

        throw error;
      }

      // Determine effective weekly limit (use incoming value if admin is changing it, else current)
      const incomingLimit = body['weeklyLimit'] !== undefined ? Number(body['weeklyLimit']) : undefined;
      const effectiveLimit = incomingLimit !== undefined ? incomingLimit : (existingUser['weeklyLimit'] as number | undefined);

      if (
        effectiveLimit !== undefined &&
        effectiveLimit > 0 &&
        normalizedSchedule.length > effectiveLimit
      ) {
        return createErrorResponse(
          `El horario supera el límite semanal del usuario (${effectiveLimit} turno${effectiveLimit === 1 ? '' : 's'})`,
          400,
          null,
          origin
        );
      }

      const patchOps: PatchOperation[] = [
        { op: 'set', path: '/defaultSchedule', value: normalizedSchedule },
      ];

      if (body['weeklyLimit'] !== undefined) {
        const limit = Number(body['weeklyLimit']);
        if (!Number.isInteger(limit) || limit < 0 || limit > 100) {
          return createErrorResponse('weeklyLimit debe ser un número entero entre 0 y 100', 400, null, origin);
        }
        patchOps.push({ op: 'set', path: '/weeklyLimit', value: limit });
      }

      const updated = await CosmosDBService.updateItem<Record<string, unknown>>(container, userId, userId, patchOps);
      const { passwordHash: _, ...userResponse } = updated;

      const oldSchedule = Array.isArray(existingUser['defaultSchedule'])
        ? (existingUser['defaultSchedule'] as ScheduleEntry[])
        : [];
      const newSchedule = normalizedSchedule;
      const firstName = typeof existingUser['firstName'] === 'string' ? existingUser['firstName'] : '';
      const lastName = typeof existingUser['lastName'] === 'string' ? existingUser['lastName'] : '';
      const avatarUrl = typeof existingUser['avatarUrl'] === 'string' ? existingUser['avatarUrl'] : undefined;

      await syncUserInWeeklyRoster(oldSchedule, newSchedule, userId, firstName, lastName, avatarUrl, ctx);

      ctx.log(`Updated schedule for user ${userId}`);
      return createSuccessResponse(userResponse, 200, origin);
    } catch (error) {
      if (error instanceof Error && /weekly roster document not found/i.test(error.message)) {
        return createErrorResponse(error.message, 404, null, origin);
      }

      ctx.error(`Error updating schedule for user ${userId}:`, error);
      return createErrorResponse('Error al actualizar el horario del usuario', 500, null, origin);
    }
  });
}

app.http('UpdateUserSchedule', {
  methods: ['PUT'],
  authLevel: 'anonymous',
  route: 'users/{userId}/schedule',
  handler: updateUserSchedule,
});
