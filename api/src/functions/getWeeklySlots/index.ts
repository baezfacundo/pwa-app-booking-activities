/**
 * @openapi
 * /settings/weekly-slots:
 *   get:
 *     tags: [Settings]
 *     summary: Get weekly slot configuration
 *     description: Returns available time slots per day and default capacity.
 *     responses:
 *       200:
 *         description: Weekly slots configuration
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
import { createErrorResponse, createSuccessResponse } from '../../shared/responses';

type WeeklySlotsDocument = Record<string, unknown> & {
  id: string;
  type: string;
  defaultCapacity: number;
  availableSlots: Record<string, string[]>;
};

const DEFAULT_SLOT_CAPACITY = 7;

function normalizeDefaultCapacity(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
    ? value
    : DEFAULT_SLOT_CAPACITY;
}

async function getWeeklySlots(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  return requireAuth(request, context, async (req) => {
    const origin = req.headers.get('origin');

    try {
      const container = CosmosDBService.getSettingsContainer();
      const weeklySlots = await CosmosDBService.getItem<WeeklySlotsDocument>(container, 'weeklySlots', 'weeklySlots');
      return createSuccessResponse({
        ...weeklySlots,
        defaultCapacity: normalizeDefaultCapacity(weeklySlots.defaultCapacity),
      }, 200, origin);
    } catch (error) {
      context.error('Error retrieving weekly slots:', error);

      if (error instanceof Error && error.message.includes('Item not found')) {
        return createErrorResponse('Configuración de horarios no encontrada', 404, null, origin);
      }

      return createErrorResponse('Error al obtener la configuración de horarios', 500, null, origin);
    }
  });
}

app.http('GetWeeklySlots', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'settings/weekly-slots',
  handler: getWeeklySlots,
});