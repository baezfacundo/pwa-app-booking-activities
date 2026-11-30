/**
 * @openapi
 * /users/{userId}:
 *   get:
 *     tags: [Users]
 *     summary: Get a user by ID
 *     parameters:
 *       - $ref: '#/components/parameters/UserId'
 *     responses:
 *       200:
 *         description: User data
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
import { requireAuth } from '../../shared/authMiddleware';
import { CosmosDBService } from '../../shared/cosmosDbService';
import { createSuccessResponse, createErrorResponse } from '../../shared/responses';

function isNotFoundError(error: unknown): boolean {
  return error instanceof Error && /not found|404/i.test(error.message);
}

async function getUserById(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  return requireAuth(request, context, async (req, ctx, userInfo) => {
    const origin = req.headers.get('origin');
    const id = req.params['userId'];

    if (!id) {
      return createErrorResponse('El ID de usuario es obligatorio', 400, null, origin);
    }

    ctx.log(`GET /api/users/${id}`);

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
      ctx.error(`Error retrieving user ${id}:`, error);
      return createErrorResponse('Error al obtener el usuario', 500, null, origin);
    }
  });
}

app.http('GetUserById', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'users/{userId}',
  handler: getUserById,
});
