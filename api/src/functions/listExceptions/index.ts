/**
 * @openapi
 * /exceptions:
 *   get:
 *     tags: [Exceptions]
 *     summary: List all schedule exceptions
 *     description: Returns all cancellation and extra exceptions ordered by date. Requires admin role.
 *     responses:
 *       200:
 *         description: List of exceptions
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { requireAuth } from '../../shared/authMiddleware';
import { CosmosDBService } from '../../shared/cosmosDbService';
import { createErrorResponse, createSuccessResponse } from '../../shared/responses';

async function listExceptions(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  return requireAuth(request, context, async (req, _ctx, userInfo) => {
    const origin = req.headers.get('origin');

    if (userInfo.role !== 'admin') {
      return createErrorResponse('Acceso denegado', 403, 'Solo los administradores pueden gestionar excepciones', origin);
    }

    try {
      const container = CosmosDBService.getExceptionsContainer();
      const exceptions = await CosmosDBService.executeQuery<Record<string, unknown>>(
        container,
        'SELECT * FROM c ORDER BY c.date ASC'
      );

      return createSuccessResponse(exceptions, 200, origin);
    } catch (error) {
      context.error('Error listing exceptions:', error);
      return createErrorResponse('Error al obtener las excepciones', 500, null, origin);
    }
  });
}

app.http('ListExceptions', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'exceptions',
  handler: listExceptions,
});