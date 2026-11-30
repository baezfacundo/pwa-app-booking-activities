/**
 * @openapi
 * /notifications:
 *   post:
 *     tags: [Notifications]
 *     summary: Create a notification
 *     description: Creates a new notification for a specific date. Requires admin role.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateNotificationRequest'
 *     responses:
 *       201:
 *         description: Notification created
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
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { v4 as uuidv4 } from 'uuid';
import { requireAuth } from '../../shared/authMiddleware';
import { CosmosDBService } from '../../shared/cosmosDbService';
import { createErrorResponse, createSuccessResponse } from '../../shared/responses';
import { initWebPush, webpush } from '../../shared/webPushService';

type NotificationType = 'announcement' | 'cancel' | 'extra-class';

type NotificationRecord = {
  id: string;
  date: string;
  message: string;
  createdAt: string;
  type: NotificationType;
  createdBy: string;
};

function isValidDateParam(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function isValidType(value: unknown): value is NotificationType {
  return typeof value === 'string'
    && ['announcement', 'cancel', 'extra-class'].includes(value);
}

type PushSubscriptionEndpoint = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
};

async function sendPushNotifications(notification: NotificationRecord, context: InvocationContext): Promise<void> {
  try {
    initWebPush();
  } catch (err) {
    context.warn('Push notifications not configured, skipping:', err);
    return;
  }

  const container = CosmosDBService.getPushSubscriptionsContainer();
  const subscriptions = await CosmosDBService.executeQuery<PushSubscriptionEndpoint>(
    container,
    'SELECT c.endpoint, c.keys FROM c',
  );

  const payload = JSON.stringify({
    title: 'Magic Performance',
    body: notification.message,
    type: notification.type,
  });

  const results = await Promise.allSettled(
    subscriptions.map(sub =>
      webpush.sendNotification(
        { endpoint: sub.endpoint, keys: sub.keys },
        payload,
      )
    )
  );

  const failed = results.filter(r => r.status === 'rejected');
  if (failed.length > 0) {
    context.warn(`Failed to send ${failed.length} push notification(s)`);
  }
}

async function createNotification(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  return requireAuth(request, context, async (req, _ctx, userInfo) => {
    const origin = req.headers.get('origin');

    if (userInfo.role !== 'admin') {
      return createErrorResponse('Acceso denegado', 403, null, origin);
    }
    let body: Record<string, unknown>;
    try {
      body = await req.json() as Record<string, unknown>;
    } catch {
      return createErrorResponse('Formato JSON inválido', 400, null, origin);
    }

    const date = body['date'];
    const message = typeof body['message'] === 'string' ? body['message'].trim() : '';
    const type = body['type'];

    if (!isValidDateParam(date)) {
      return createErrorResponse('La fecha debe tener el formato YYYY-MM-DD', 400, null, origin);
    }

    if (!message) {
      return createErrorResponse('El mensaje es obligatorio', 400, null, origin);
    }

    if (!isValidType(type)) {
      return createErrorResponse('El tipo debe ser uno de: announcement, cancel, extra-class', 400, null, origin);
    }

    try {
      const container = CosmosDBService.getNotificationsContainer();
      const item: NotificationRecord = {
        id: uuidv4(),
        date,
        message,
        createdAt: new Date().toISOString(),
        type,
        createdBy: userInfo.user_id
      };

      const created = await CosmosDBService.createItem<NotificationRecord>(container, item);

      // Await push notifications so they complete before the function runtime exits
      await sendPushNotifications(created, context);

      return createSuccessResponse(created, 201, origin);
    } catch (error) {
      context.error('Error creating notification:', error);
      return createErrorResponse('Error al crear la notificación', 500, null, origin);
    }
  });
}

app.http('CreateNotification', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'notifications',
  handler: createNotification,
});
