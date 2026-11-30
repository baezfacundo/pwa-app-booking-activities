/**
 * @openapi
 * /users/me:
 *   get:
 *     tags: [Users]
 *     summary: Get the current authenticated user
 *     responses:
 *       200:
 *         description: Current user data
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

function isNotFoundError(error: unknown): boolean {
  return error instanceof Error && /not found|404/i.test(error.message);
}

async function getCurrentUser(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  return requireAuth(request, context, async (req, ctx, userInfo) => {
    const origin = req.headers.get('origin');
    const id = userInfo.user_id;

    ctx.log(`GET /api/users/me - id: ${id}`);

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

      const { passwordHash: _, ...userResponse } = user;
      return createSuccessResponse(userResponse, 200, origin);
    } catch (error) {
      ctx.error('Error retrieving current user:', error);
      return createErrorResponse('Error al obtener la información del usuario', 500, null, origin);
    }
  });
}

app.http('GetCurrentUser', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'users/me',
  handler: getCurrentUser,
});
