/**
 * @openapi
 * /exceptions:
 *   post:
 *     tags: [Exceptions]
 *     summary: Create a schedule exception
 *     description: Creates a cancellation or extra-slot exception for a specific date. Requires admin role.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateExceptionRequest'
 *     responses:
 *       201:
 *         description: Exception created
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
 *       409:
 *         $ref: '#/components/responses/Conflict'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { v4 as uuidv4 } from 'uuid';
import { requireAuth } from '../../shared/authMiddleware';
import { CosmosDBService } from '../../shared/cosmosDbService';
import { createErrorResponse, createSuccessResponse } from '../../shared/responses';

type ExceptionType = 'cancel' | 'extra';

type ExceptionRecord = {
  id: string;
  date: string;
  exceptionType: ExceptionType;
  reason?: string;
  timeSlots?: string[];
  createdAt: string;
};

function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function formatLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function normalizeTimeSlots(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return Array.from(new Set(value.flatMap((entry) => {
    if (typeof entry !== 'string') {
      return [];
    }

    const normalized = entry.trim();
    // Validate 24-hour time: HH (00-23) and MM (00-59)
    return /^([01]\d|2[0-3]):([0-5]\d)$/.test(normalized) ? [normalized] : [];
  }))).sort();
}

async function createException(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  return requireAuth(request, context, async (req, _ctx, userInfo) => {
    const origin = req.headers.get('origin');

    if (userInfo.role !== 'admin') {
      return createErrorResponse('Acceso denegado', 403, 'Solo los administradores pueden gestionar excepciones', origin);
    }

    let body: Record<string, unknown>;
    try {
      body = await req.json() as Record<string, unknown>;
    } catch {
      return createErrorResponse('Formato JSON inválido', 400, null, origin);
    }

    const date = body['date'];
    const exceptionType = body['exceptionType'];
    const reason = typeof body['reason'] === 'string' ? body['reason'].trim() : undefined;
    const timeSlots = normalizeTimeSlots(body['timeSlots']);

    if (!isIsoDate(date)) {
      return createErrorResponse('La fecha debe tener el formato YYYY-MM-DD', 400, null, origin);
    }

    if (exceptionType !== 'cancel' && exceptionType !== 'extra') {
      return createErrorResponse('exceptionType debe ser cancel o extra', 400, null, origin);
    }

    if (exceptionType === 'extra' && !timeSlots.length) {
      return createErrorResponse('Las excepciones de tipo extra requieren al menos un horario', 400, null, origin);
    }

    try {
      const container = CosmosDBService.getExceptionsContainer();
      const existing = await CosmosDBService.executeQuery<Record<string, unknown>>(
        container,
        'SELECT * FROM c WHERE c.date = @date',
        [{ name: '@date', value: date }]
      );

      if (existing.length) {
        return createErrorResponse('Ya existe una excepción para esta fecha', 409, null, origin);
      }

      const item: ExceptionRecord = {
        id: uuidv4(),
        date,
        exceptionType,
        createdAt: new Date().toISOString(),
      };

      if (reason) {
        item.reason = reason;
      }

      if (timeSlots.length) {
        item.timeSlots = timeSlots;
      }

      const created = await CosmosDBService.createItem(container, item);

      if (exceptionType === 'cancel') {
        try {
          const notificationMessage = reason
            ? `Se cancelaron las clases del dia ${date}: ${reason}`
            : `Se cancelaron las clases del dia ${date}`;
          const notificationsContainer = CosmosDBService.getNotificationsContainer();
          await CosmosDBService.createItem(notificationsContainer, {
            id: uuidv4(),
            date: formatLocalIsoDate(new Date()),
            message: notificationMessage,
            createdAt: new Date().toISOString(),
            type: 'cancel',
            createdBy: userInfo.user_id,
          });
        } catch (notifError) {
          context.error('Error creating cancel notification:', notifError);
        }
      }

      if (exceptionType === 'extra') {
        try {
          const notificationsContainer = CosmosDBService.getNotificationsContainer();
          await CosmosDBService.createItem(notificationsContainer, {
            id: uuidv4(),
            date: formatLocalIsoDate(new Date()),
            message: `Se agregó el ${date} de entrenamiento.`,
            createdAt: new Date().toISOString(),
            type: 'extra-class',
            createdBy: userInfo.user_id,
          });
        } catch (notifError) {
          context.error('Error creating extra-class notification:', notifError);
        }
      }

      return createSuccessResponse(created, 201, origin);
    } catch (error) {
      context.error('Error creating exception:', error);
      return createErrorResponse('Error al crear la excepción', 500, null, origin);
    }
  });
}

app.http('CreateException', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'exceptions',
  handler: createException,
});