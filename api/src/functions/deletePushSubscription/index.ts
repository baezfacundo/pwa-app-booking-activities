/**
 * @openapi
 * /push-subscriptions:
 *   delete:
 *     tags: [PushNotifications]
 *     summary: Delete a push subscription
 *     description: Removes a Web Push subscription for the authenticated user.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/DeletePushSubscriptionRequest'
 *     responses:
 *       200:
 *         description: Subscription deleted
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
import { createHash } from 'crypto';
import { requireAuth } from '../../shared/authMiddleware';
import { CosmosDBService } from '../../shared/cosmosDbService';
import { createErrorResponse, createSuccessResponse } from '../../shared/responses';

async function deletePushSubscription(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  return requireAuth(request, context, async (req, _ctx, userInfo) => {
    const origin = req.headers.get('origin');

    let body: Record<string, unknown>;
    try {
      body = await req.json() as Record<string, unknown>;
    } catch {
      return createErrorResponse('Formato JSON inválido', 400, null, origin);
    }

    const endpoint = body['endpoint'];

    if (typeof endpoint !== 'string' || !endpoint) {
      return createErrorResponse('El endpoint es obligatorio', 400, null, origin);
    }

    try {
      const container = CosmosDBService.getPushSubscriptionsContainer();
      const id = createHash('sha256').update(`${userInfo.user_id}:${endpoint}`).digest('hex');

      try {
        await container.item(id, id).delete();
        return createSuccessResponse({ deleted: true }, 200, origin);
      } catch (deleteError: unknown) {
        const err = deleteError as { statusCode?: number; code?: number | string };
        if (err?.statusCode === 404 || err?.code === 404 || err?.code === '404') {
          return createSuccessResponse({ deleted: false }, 200, origin);
        }
        throw deleteError;
      }
    } catch (error) {
      context.error('Error deleting push subscription:', error);
      return createErrorResponse('Error al eliminar la suscripción push', 500, null, origin);
    }
  });
}

app.http('DeletePushSubscription', {
  methods: ['DELETE'],
  authLevel: 'anonymous',
  route: 'push-subscriptions',
  handler: deletePushSubscription,
});
