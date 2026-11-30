/**
 * @openapi
 * /users:
 *   get:
 *     tags: [Users]
 *     summary: List all users
 *     description: Returns all users. Requires admin role.
 *     responses:
 *       200:
 *         description: List of users
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { requireAuth } from '../../shared/authMiddleware';
import { CosmosDBService } from '../../shared/cosmosDbService';
import { createSuccessResponse, createErrorResponse } from '../../shared/responses';

async function listUsers(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  return requireAuth(request, context, async (req, ctx, userInfo) => {
    const origin = req.headers.get('origin');

    if (userInfo.role !== 'admin') {
      return createErrorResponse('Acceso denegado', 403, 'Solo los administradores pueden listar todos los usuarios', origin);
    }

    ctx.log('GET /api/users');

    try {
      const container = CosmosDBService.getUsersContainer();
      const users = await CosmosDBService.executeQuery<Record<string, unknown>>(
        container,
        'SELECT * FROM c'
      );

      const usersResponse = users.map(({ passwordHash: _, ...user }) => user);

      return createSuccessResponse(usersResponse, 200, origin);
    } catch (error) {
      ctx.error('Error listing users:', error);
      return createErrorResponse('Error al listar los usuarios', 500, null, origin);
    }
  });
}

app.http('ListUsers', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'users',
  handler: listUsers,
});
