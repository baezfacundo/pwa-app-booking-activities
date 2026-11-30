/**
 * @openapi
 * /exceptions/{exceptionId}:
 *   delete:
 *     tags: [Exceptions]
 *     summary: Delete a schedule exception
 *     description: Removes a schedule exception by its ID. Requires admin role.
 *     parameters:
 *       - in: path
 *         name: exceptionId
 *         required: true
 *         schema:
 *           type: string
 *           example: "550e8400-e29b-41d4-a716-446655440000"
 *     responses:
 *       200:
 *         description: Exception deleted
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
import { createErrorResponse, createSuccessResponse } from '../../shared/responses';

type ExceptionRecord = Record<string, unknown> & {
  id: string;
  date: string;
};

async function deleteException(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  return requireAuth(request, context, async (req, _ctx, userInfo) => {
    const origin = req.headers.get('origin');
    const exceptionId = req.params['exceptionId'];

    if (userInfo.role !== 'admin') {
      return createErrorResponse('Acceso denegado', 403, 'Solo los administradores pueden gestionar excepciones', origin);
    }

    if (!exceptionId) {
      return createErrorResponse('El ID de la excepción es obligatorio', 400, null, origin);
    }

    try {
      const container = CosmosDBService.getExceptionsContainer();
      const matches = await CosmosDBService.executeQuery<ExceptionRecord>(
        container,
        'SELECT * FROM c WHERE c.id = @id',
        [{ name: '@id', value: exceptionId }]
      );

      if (!matches.length) {
        return createErrorResponse('Excepción no encontrada', 404, null, origin);
      }

      await CosmosDBService.deleteItem(container, matches[0].id, matches[0].date);
      return createSuccessResponse({ id: exceptionId }, 200, origin);
    } catch (error) {
      context.error(`Error deleting exception ${exceptionId}:`, error);
      return createErrorResponse('Error al eliminar la excepción', 500, null, origin);
    }
  });
}

app.http('DeleteException', {
  methods: ['DELETE'],
  authLevel: 'anonymous',
  route: 'exceptions/{exceptionId}',
  handler: deleteException,
});