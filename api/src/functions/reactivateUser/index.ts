/**
 * @openapi
 * /users/{userId}/reactivate:
 *   patch:
 *     tags: [Users]
 *     summary: Reactivate a deactivated user account
 *     description: Sets isActive=true. Requires admin role.
 *     parameters:
 *       - $ref: '#/components/parameters/UserId'
 *     responses:
 *       200:
 *         description: User reactivated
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
import { PatchOperation } from '@azure/cosmos';

function isNotFoundError(error: unknown): boolean {
  return error instanceof Error && /not found|404/i.test(error.message);
}

async function reactivateUser(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  return requireAuth(request, context, async (req, ctx, userInfo) => {
    const origin = req.headers.get('origin');
    const userId = req.params['userId'];

    if (!userId) {
      return createErrorResponse('El ID de usuario es obligatorio', 400, null, origin);
    }

    if (userInfo.role !== 'admin') {
      return createErrorResponse('Acceso denegado', 403, 'Solo los administradores pueden reactivar cuentas', origin);
    }

    try {
      const container = CosmosDBService.getUsersContainer();
      let user: Record<string, unknown>;
      try {
        user = await CosmosDBService.getItem<Record<string, unknown>>(container, userId, userId);
      } catch (error) {
        if (isNotFoundError(error)) {
          return createErrorResponse('Usuario no encontrado', 404, null, origin);
        }

        throw error;
      }

      if (user['isActive'] !== false) {
        return createErrorResponse('El usuario ya está activo', 409, null, origin);
      }      

      const patchOps: PatchOperation[] = [
        { op: 'set', path: '/isActive', value: true },
        { op: 'set', path: '/updatedAt', value: new Date().toISOString() },
      ];

      if ('deactivatedAt' in user) {
        patchOps.push({ op: 'remove', path: '/deactivatedAt' });
      }

      const updated = await CosmosDBService.updateItem<Record<string, unknown>>(container, userId, userId, patchOps);
      const { passwordHash: _, ...userResponse } = updated;

      ctx.log(`Reactivated user ${userId}`);
      return createSuccessResponse(userResponse, 200, origin);
    } catch (error) {
      ctx.error(`Error reactivating user ${userId}:`, error);
      return createErrorResponse('Error al reactivar el usuario', 500, null, origin);
    }
  });
}

app.http('ReactivateUser', {
  methods: ['PATCH'],
  authLevel: 'anonymous',
  route: 'users/{userId}/reactivate',
  handler: reactivateUser,
});
