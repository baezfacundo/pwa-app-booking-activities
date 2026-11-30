/**
 * @openapi
 * /users/{userId}/password:
 *   put:
 *     tags: [Users]
 *     summary: Change user password
 *     description: Changes the user's password. Non-admins must supply currentPassword. Own account or admin.
 *     parameters:
 *       - $ref: '#/components/parameters/UserId'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ChangePasswordRequest'
 *     responses:
 *       200:
 *         description: Password changed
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
import { settings } from '../../shared/settings';
import { PatchOperation } from '@azure/cosmos';
import bcrypt from 'bcryptjs';

function isNotFoundError(error: unknown): boolean {
  return error instanceof Error && /not found|404/i.test(error.message);
}

async function changeUserPassword(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  return requireAuth(request, context, async (req, ctx, userInfo) => {
    const origin = req.headers.get('origin');
    const id = req.params['userId'];

    if (!id) {
      return createErrorResponse('El ID de usuario es obligatorio', 400, null, origin);
    }

    if (userInfo.user_id !== id && userInfo.role !== 'admin') {
      return createErrorResponse('Acceso denegado', 403, 'Solo puedes cambiar tu propia contraseña', origin);
    }

    let body: Record<string, unknown>;
    try {
      body = await req.json() as Record<string, unknown>;
    } catch {
      return createErrorResponse('Formato JSON inválido', 400, null, origin);
    }

    const currentPassword = sanitizeString(body['currentPassword'] as string, 100);
    const newPassword = sanitizeString(body['newPassword'] as string, 100);

    if (!newPassword) {
      return createErrorResponse('La nueva contraseña es obligatoria', 400, null, origin);
    }

    if (newPassword.length < 6) {
      return createErrorResponse('La contraseña debe tener al menos 6 caracteres', 400, null, origin);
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

      // Even when auth is bypassed locally, require the current password for safety.
      if (userInfo.role !== 'admin' || settings.shouldBypassAuth()) {
        if (!currentPassword) {
          return createErrorResponse('La contraseña actual es obligatoria', 400, null, origin);
        }
        const valid = await bcrypt.compare(currentPassword, user['passwordHash'] as string);
        if (!valid) {
          return createErrorResponse('La contraseña actual es incorrecta', 401, null, origin);
        }
      }

      const newHash = await bcrypt.hash(newPassword, 10);
      const patchOps: PatchOperation[] = [
        { op: 'set', path: '/passwordHash', value: newHash },
        { op: 'set', path: '/updatedAt', value: new Date().toISOString() },
      ];

      await CosmosDBService.updateItem(container, id, id, patchOps);

      ctx.log(`Changed password for user ${id}`);
      return createSuccessResponse({ message: 'Password changed successfully' }, 200, origin);
    } catch (error) {
      ctx.error(`Error changing password for user ${id}:`, error);
      return createErrorResponse('Error al cambiar la contraseña', 500, null, origin);
    }
  });
}

app.http('ChangeUserPassword', {
  methods: ['PUT'],
  authLevel: 'anonymous',
  route: 'users/{userId}/password',
  handler: changeUserPassword,
});
