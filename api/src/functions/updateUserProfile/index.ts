/**
 * @openapi
 * /users/{userId}/profile:
 *   put:
 *     tags: [Users]
 *     summary: Update user profile
 *     description: Updates profile fields (firstName, lastName, birthDate, avatarUrl, weeklyLimit, role). Own account or admin.
 *     parameters:
 *       - $ref: '#/components/parameters/UserId'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateProfileRequest'
 *     responses:
 *       200:
 *         description: Profile updated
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
import { sanitizeString } from '../../shared/validation';
import { PatchOperation, SqlParameter } from '@azure/cosmos';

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
  users: WeeklyRosterUser[];
};

function isNotFoundError(error: unknown): boolean {
  return error instanceof Error && /not found|404/i.test(error.message);
}

async function syncProfileInWeeklyRoster(
  defaultSchedule: ScheduleEntry[],
  userId: string,
  updates: { firstName?: string; lastName?: string; avatarUrl?: string },
  ctx: InvocationContext,
): Promise<void> {
  if (defaultSchedule.length === 0) return;

  const documentIds = defaultSchedule.map((e) => `${e.day}|${e.time}`);
  const container = CosmosDBService.getWeeklyRosterContainer();

  const parameters: SqlParameter[] = documentIds.map((id, i) => ({ name: `@id${i}`, value: id }));
  const placeholders = parameters.map((p) => p.name).join(', ');
  const query = `SELECT * FROM c WHERE c.id IN (${placeholders})`;

  const docs = await CosmosDBService.executeQuery<WeeklyRosterSlotDocument>(container, query, parameters);

  for (const doc of docs) {
    const userIndex = doc.users.findIndex((u) => u.userId === userId);
    if (userIndex === -1) continue;

    const updatedUser: WeeklyRosterUser = {
      ...doc.users[userIndex],
      ...(updates.firstName !== undefined ? { firstName: updates.firstName } : {}),
      ...(updates.lastName !== undefined ? { lastName: updates.lastName } : {}),
      ...(updates.avatarUrl !== undefined ? { avatarUrl: updates.avatarUrl } : {}),
    };
    doc.users[userIndex] = updatedUser;

    const partitionKey = doc.id.split('|')[0];
    await CosmosDBService.updateItem<WeeklyRosterSlotDocument>(container, doc.id, partitionKey, [
      { op: 'set', path: '/users', value: doc.users },
    ]);
    ctx.log(`Updated profile for user ${userId} in weekly roster slot ${doc.id}`);
  }
}

async function updateUserProfile(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  return requireAuth(request, context, async (req, ctx, userInfo) => {
    const origin = req.headers.get('origin');
    const userId = req.params['userId'];

    if (!userId) {
      return createErrorResponse('El ID de usuario es obligatorio', 400, null, origin);
    }

    if (userInfo.user_id !== userId && userInfo.role !== 'admin') {
      return createErrorResponse('Acceso denegado', 403, 'Solo puedes actualizar tu propio perfil', origin);
    }

    let body: Record<string, unknown>;
    try {
      body = await req.json() as Record<string, unknown>;
    } catch {
      return createErrorResponse('Formato JSON inválido', 400, null, origin);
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
      const patchOps: PatchOperation[] = [];
      const profileUpdates: { firstName?: string; lastName?: string; avatarUrl?: string } = {};

      if (body['firstName'] !== undefined) {
        const val = sanitizeString(body['firstName'], 50);
        patchOps.push({ op: 'set', path: '/firstName', value: val });
        profileUpdates.firstName = val;
      }
      if (body['lastName'] !== undefined) {
        const val = sanitizeString(body['lastName'], 50);
        patchOps.push({ op: 'set', path: '/lastName', value: val });
        profileUpdates.lastName = val;
      }
      if (body['birthDate'] !== undefined) patchOps.push({ op: 'set', path: '/birthDate', value: sanitizeString(body['birthDate'], 20) });
      if (body['avatarUrl'] !== undefined) {
        const val = sanitizeString(body['avatarUrl'], 500);
        patchOps.push({ op: 'set', path: '/avatarUrl', value: val });
        profileUpdates.avatarUrl = val;
      }
      if (body['weeklyLimit'] !== undefined) {
        const limit = Number(body['weeklyLimit']);
        if (!Number.isInteger(limit) || limit < 0 || limit > 100) {
          return createErrorResponse('weeklyLimit debe ser un número entero entre 0 y 100', 400, null, origin);
        }
        patchOps.push({ op: 'set', path: '/weeklyLimit', value: limit });
      }

      if (body['role'] !== undefined) {
        if (userInfo.role !== 'admin') {
          return createErrorResponse('Acceso denegado', 403, 'Solo los administradores pueden cambiar los roles de usuario', origin);
        }
        const role = body['role'];
        if (role !== 'admin' && role !== 'member') {
          return createErrorResponse('El rol debe ser "admin" o "member"', 400, null, origin);
        }
        patchOps.push({ op: 'set', path: '/role', value: role });
      }

      if (!patchOps.length) {
        return createErrorResponse('No hay campos válidos para actualizar', 400, null, origin);
      }

      const updated = await CosmosDBService.updateItem<Record<string, unknown>>(container, userId, userId, patchOps);
      const { passwordHash: _, ...userResponse } = updated;

      if (Object.keys(profileUpdates).length > 0) {
        const defaultSchedule = Array.isArray(existingUser['defaultSchedule'])
          ? (existingUser['defaultSchedule'] as ScheduleEntry[])
          : [];
        await syncProfileInWeeklyRoster(defaultSchedule, userId, profileUpdates, ctx);
      }

      ctx.log(`Updated profile for user ${userId}`);
      return createSuccessResponse(userResponse, 200, origin);
    } catch (error) {
      ctx.error(`Error updating user profile ${userId}:`, error);
      return createErrorResponse('Error al actualizar el perfil de usuario', 500, null, origin);
    }
  });
}

app.http('UpdateUserProfile', {
  methods: ['PUT'],
  authLevel: 'anonymous',
  route: 'users/{userId}/profile',
  handler: updateUserProfile,
});
