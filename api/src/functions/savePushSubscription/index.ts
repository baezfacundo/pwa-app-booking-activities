/**
 * @openapi
 * /push-subscriptions:
 *   post:
 *     tags: [PushNotifications]
 *     summary: Save a push subscription
 *     description: Saves a Web Push subscription for the authenticated user so they receive push notifications.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PushSubscriptionRequest'
 *     responses:
 *       201:
 *         description: Subscription saved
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

type PushSubscriptionKeys = {
  p256dh: string;
  auth: string;
};

type PushSubscriptionRecord = {
  id: string;
  userId: string;
  endpoint: string;
  keys: PushSubscriptionKeys;
  createdAt: string;
};

function isValidKeys(value: unknown): value is PushSubscriptionKeys {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return typeof candidate['p256dh'] === 'string' && candidate['p256dh'].length > 0
    && typeof candidate['auth'] === 'string' && candidate['auth'].length > 0;
}

async function savePushSubscription(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  return requireAuth(request, context, async (req, _ctx, userInfo) => {
    const origin = req.headers.get('origin');

    let body: Record<string, unknown>;
    try {
      body = await req.json() as Record<string, unknown>;
    } catch {
      return createErrorResponse('Formato JSON inválido', 400, null, origin);
    }

    const endpoint = body['endpoint'];
    const keys = body['keys'];

    if (typeof endpoint !== 'string' || !endpoint) {
      return createErrorResponse('El endpoint es obligatorio', 400, null, origin);
    }

    if (!isValidKeys(keys)) {
      return createErrorResponse('keys.p256dh y keys.auth son obligatorios', 400, null, origin);
    }

    try {
      const container = CosmosDBService.getPushSubscriptionsContainer();

      // SHA-256 of "userId:endpoint" gives a fixed-length id within Cosmos DB limits
      const id = createHash('sha256').update(`${userInfo.user_id}:${endpoint}`).digest('hex');

      const item: PushSubscriptionRecord = {
        id,
        userId: userInfo.user_id,
        endpoint,
        keys,
        createdAt: new Date().toISOString(),
      };

      await container.items.upsert(item);

      return createSuccessResponse({ id }, 201, origin);
    } catch (error) {
      context.error('Error saving push subscription:', error);
      return createErrorResponse('Error al guardar la suscripción push', 500, null, origin);
    }
  });
}

app.http('SavePushSubscription', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'push-subscriptions',
  handler: savePushSubscription,
});
