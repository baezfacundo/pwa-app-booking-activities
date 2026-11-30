/**
 * @openapi
 * /notifications/{date}:
 *   get:
 *     tags: [Notifications]
 *     summary: Get notifications for a date
 *     parameters:
 *       - in: path
 *         name: date
 *         required: true
 *         schema:
 *           type: string
 *           format: date
 *           example: "2025-01-20"
 *     responses:
 *       200:
 *         description: List of notifications for the date
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { requireAuth } from '../../shared/authMiddleware';
import { CosmosDBService } from '../../shared/cosmosDbService';
import { createErrorResponse, createSuccessResponse } from '../../shared/responses';

type NotificationRecord = {
  id: string;
  date: string;
  message: string;
  createdAt: string;
  type: string;
  createdBy: string;
};

function isValidDateParam(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

async function getNotifications(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  return requireAuth(request, context, async (req) => {
    const origin = req.headers.get('origin');
    const date = req.params['date'];

    if (!date) {
      return createErrorResponse('La fecha es obligatoria', 400, null, origin);
    }

    if (!isValidDateParam(date)) {
      return createErrorResponse('La fecha debe tener el formato YYYY-MM-DD', 400, null, origin);
    }

    try {
      const container = CosmosDBService.getNotificationsContainer();
      const notifications = await CosmosDBService.executeQuery<NotificationRecord>(
        container,
        [
          'SELECT c.id, c.date, c.message, c.createdAt, c.type, c.createdBy',
          'FROM c',
          'WHERE c.date = @date',
          'ORDER BY c.createdAt DESC',
        ].join(' '),
        [{ name: '@date', value: date }]
      );

      return createSuccessResponse(notifications, 200, origin);
    } catch (error) {
      context.error(`Error retrieving notifications for ${date}:`, error);
      return createErrorResponse('Error al obtener las notificaciones', 500, null, origin);
    }
  });
}

app.http('GetNotifications', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'notifications/{date}',
  handler: getNotifications,
});
