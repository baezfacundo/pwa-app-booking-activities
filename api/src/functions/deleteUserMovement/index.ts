/**
 * @openapi
 * /user-movements/{movementId}:
 *   delete:
 *     tags: [User Movements]
 *     summary: Delete a user movement
 *     description: Deletes a movement by its ID (YYYY-MM-DD|HH:MM format). Own movements or admin.
 *     parameters:
 *       - in: path
 *         name: movementId
 *         required: true
 *         schema:
 *           type: string
 *           example: "2025-01-20|09:00"
 *         description: Movement ID in YYYY-MM-DD|HH:MM format
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *         description: User ID (defaults to current user)
 *     responses:
 *       200:
 *         description: Movement deleted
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

interface MovementRecord {
  id: string;
  userId: string;
  movementType: string;
  fromSlot: string;
  createdAt: string;
}

function isValidMovementId(value: string): boolean {
  const match = value.match(/^(\d{4}-\d{2}-\d{2})\|([01]\d|2[0-3]):[0-5]\d$/);
  if (!match) {
    return false;
  }

  const parsedDate = new Date(`${match[1]}T00:00:00.000Z`);
  return !Number.isNaN(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === match[1];
}

async function deleteUserMovement(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  return requireAuth(request, context, async (req, ctx, userInfo) => {
    const origin = req.headers.get('origin');
    const movementId = req.params['movementId'];
    const userId = req.query.get('userId') ?? userInfo.user_id;

    if (!movementId) {
      return createErrorResponse('El ID del movimiento es obligatorio', 400, null, origin);
    }

    if (!isValidMovementId(movementId)) {
      return createErrorResponse('movementId debe tener el formato YYYY-MM-DD|HH:MM', 400, null, origin);
    }

    try {
      const container = CosmosDBService.getUserMovementsContainer();
      let movement: MovementRecord;
      try {
        movement = await CosmosDBService.getItem<MovementRecord>(container, movementId, userId);
      } catch {
        return createErrorResponse('Movimiento de usuario no encontrado', 404, null, origin);
      }

      if (userInfo.user_id !== movement.userId && userInfo.role !== 'admin') {
        return createErrorResponse('Acceso denegado', 403, 'Solo puedes eliminar tus propios movimientos', origin);
      }

      await CosmosDBService.deleteItem(container, movementId, userId);

      ctx.log(`Deleted user movement ${movementId}`);
      return createSuccessResponse({ message: 'User movement deleted successfully' }, 200, origin);
    } catch (error) {
      ctx.error(`Error deleting user movement ${movementId}:`, error);
      return createErrorResponse('Error al eliminar el movimiento de usuario', 500, null, origin);
    }
  });
}

app.http('DeleteUserMovement', {
  methods: ['DELETE'],
  authLevel: 'anonymous',
  route: 'user-movements/{movementId}',
  handler: deleteUserMovement,
});
