/**
 * @openapi
 * /users/{userId}/deactivate:
 *   patch:
 *     tags: [Users]
 *     summary: Deactivate a user account
 *     description: Sets isActive=false, clears schedule and removes movements. Own account or admin.
 *     parameters:
 *       - $ref: '#/components/parameters/UserId'
 *     responses:
 *       200:
 *         description: User deactivated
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
 *       409:
 *         $ref: '#/components/responses/Conflict'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { requireAuth } from '../../shared/authMiddleware';
import { CosmosDBService } from '../../shared/cosmosDbService';
import { createSuccessResponse, createErrorResponse } from '../../shared/responses';
import { BulkOperationType, PatchOperation } from '@azure/cosmos';

type ScheduleEntry = {
  day: string;
  time: string;
};

type WeeklyRosterUser = {
  userId: string;
  [key: string]: unknown;
};

type WeeklyRosterSlotDocument = Record<string, unknown> & {
  id: string;
  dayOfWeek: string;
  users: WeeklyRosterUser[];
  totalUsers: number;
};

function isNotFoundError(error: unknown): boolean {
  return error instanceof Error && /not found|404/i.test(error.message);
}

async function removeUserFromWeeklyRoster(
  defaultSchedule: ScheduleEntry[],
  userId: string,
  ctx: InvocationContext,
): Promise<void> {
  if (defaultSchedule.length === 0) return;

  const container = CosmosDBService.getWeeklyRosterContainer();

  for (const entry of defaultSchedule) {
    const documentId = `${entry.day}|${entry.time}`;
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
      await CosmosDBService.replaceItem<WeeklyRosterSlotDocument>(container, doc, partitionKey);
      ctx.log(`Removed user ${userId} from weekly roster slot ${documentId}`);
    }
  }
}

async function deleteUserMovements(userId: string, ctx: InvocationContext): Promise<void> {
  const movementsContainer = CosmosDBService.getUserMovementsContainer();
  const movements = await CosmosDBService.executeQuery<{ id: string }>(
    movementsContainer,
    'SELECT c.id FROM c WHERE c.userId = @userId',
    [{ name: '@userId', value: userId }],
  );

  if (movements.length === 0) return;

  const operations = movements.map((m) => ({
    operationType: BulkOperationType.Delete,
    id: m.id,
    partitionKey: userId,
  }));

  // bulk handles internal batching (up to 100 ops per physical batch)
  await movementsContainer.items.bulk(operations);
  ctx.log(`Deleted ${movements.length} movements for user ${userId}`);
}

async function deactivateUser(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  return requireAuth(request, context, async (req, ctx, userInfo) => {
    const origin = req.headers.get('origin');
    const id = req.params['userId'];

    if (!id) {
      return createErrorResponse('El ID de usuario es obligatorio', 400, null, origin);
    }

    if (userInfo.user_id !== id && userInfo.role !== 'admin') {
      return createErrorResponse('Acceso denegado', 403, 'Solo puedes desactivar tu propia cuenta', origin);
    }

    try {
      const container = CosmosDBService.getUsersContainer();
      let user: Record<string, unknown>;
      try {
        user = await CosmosDBService.getItem<Record<string, unknown>>(container, id, id);
      } catch (error) {
        if (isNotFoundError(error)) {
          return createErrorResponse('Usuario no encontrado', 404, null, origin);
        }

        throw error;
      }

      if (user['isActive'] === false) {
        return createErrorResponse('El usuario ya está desactivado', 409, null, origin);
      }

      const patchOps: PatchOperation[] = [
        { op: 'set', path: '/isActive', value: false },
        { op: 'set', path: '/defaultSchedule', value: [] },
        { op: 'set', path: '/deactivatedAt', value: new Date().toISOString() },
        { op: 'set', path: '/updatedAt', value: new Date().toISOString() },
      ];

      const updated = await CosmosDBService.updateItem<Record<string, unknown>>(container, id, id, patchOps);
      const { passwordHash: _, ...userResponse } = updated;

      const defaultSchedule = Array.isArray(user['defaultSchedule'])
        ? (user['defaultSchedule'] as ScheduleEntry[])
        : [];

      await Promise.all([
        removeUserFromWeeklyRoster(defaultSchedule, id, ctx),
        deleteUserMovements(id, ctx),
      ]);

      ctx.log(`Deactivated user ${id}`);
      return createSuccessResponse(userResponse, 200, origin);
    } catch (error) {
      ctx.error(`Error deactivating user ${id}:`, error);
      return createErrorResponse('Error al desactivar el usuario', 500, null, origin);
    }
  });
}

app.http('DeactivateUser', {
  methods: ['PATCH'],
  authLevel: 'anonymous',
  route: 'users/{userId}/deactivate',
  handler: deactivateUser,
});
