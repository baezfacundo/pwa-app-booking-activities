/**
 * @openapi
 * /roster/slots:
 *   get:
 *     tags: [Roster]
 *     summary: Get weekly roster slots with current enrollment counts
 *     description: >
 *       Returns all weekly template slots with their capacity and current enrollment counts.
 *       When `day` is provided, each slot also includes an `enrolled` array with the id, name,
 *       and optional avatar of each enrolled user.
 *     parameters:
 *       - in: query
 *         name: day
 *         schema:
 *           type: string
 *           enum: [monday, tuesday, wednesday, thursday, friday, saturday, sunday]
 *         required: false
 *         description: Filter slots to a specific day of the week. When provided, each slot includes enrolled user details.
 *     responses:
 *       200:
 *         description: List of roster slots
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
import { createSuccessResponse, createErrorResponse } from '../../shared/responses';

const VALID_DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const;

type EnrolledUser = {
  id: string;
  name: string;
  avatar?: string;
};

type WeeklyRosterSlotDoc = Record<string, unknown> & {
  id: string;
  capacity: number;
  totalUsers: number;
  users?: Array<{ userId: string; firstName?: string; lastName?: string; avatarUrl?: string }>;
};

type RosterSlotInfo = {
  day: string;
  time: string;
  capacity: number;
  totalUsers: number;
  enrolled?: EnrolledUser[];
};

function buildEnrolledUserName(user: { userId: string; firstName?: string; lastName?: string }): string {
  const firstName = (user.firstName ?? '').trim();
  const lastName = (user.lastName ?? '').trim();
  const fullName = [firstName, lastName].filter(Boolean).join(' ');

  return fullName || user.userId;
}

async function getWeeklyRosterSlots(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  return requireAuth(request, context, async (req) => {
    const origin = req.headers.get('origin');
    const day = req.query.get('day');

    if (day !== null && !(VALID_DAYS as readonly string[]).includes(day)) {
      return createErrorResponse('Parámetro de día inválido', 400, null, origin);
    }

    try {
      const container = CosmosDBService.getWeeklyRosterContainer();

      // Weekly template slot docs have ids in the format "day|HH:MM", e.g. "monday|09:00"
      let docs: WeeklyRosterSlotDoc[];
      if (day) {
        // Filter by day prefix and include enrolled users
        docs = await CosmosDBService.executeQuery<WeeklyRosterSlotDoc>(
          container,
          "SELECT c.id, c.capacity, c.totalUsers, c.users FROM c WHERE STARTSWITH(c.id, @prefix)",
          [{ name: '@prefix', value: `${day}|` }],
        );
      } else {
        docs = await CosmosDBService.executeQuery<WeeklyRosterSlotDoc>(
          container,
          "SELECT c.id, c.capacity, c.totalUsers FROM c WHERE CONTAINS(c.id, '|')",
        );
      }

      const slots: RosterSlotInfo[] = docs.map((doc) => {
        const separatorIndex = doc.id.indexOf('|');
        const slotDay = doc.id.slice(0, separatorIndex);
        const time = doc.id.slice(separatorIndex + 1);

        const slot: RosterSlotInfo = {
          day: slotDay,
          time,
          capacity: typeof doc.capacity === 'number' ? doc.capacity : 0,
          totalUsers: typeof doc.totalUsers === 'number' ? doc.totalUsers : 0,
        };

        if (day && Array.isArray(doc.users)) {
          slot.enrolled = doc.users.map((u) => ({
            id: u.userId,
            name: buildEnrolledUserName(u),
            ...(u.avatarUrl ? { avatar: u.avatarUrl } : {}),
          }));
        }

        return slot;
      });

      return createSuccessResponse(slots, 200, origin);
    } catch (error) {
      context.error('Error retrieving weekly roster slots:', error);
      return createErrorResponse('Error al obtener los horarios del roster semanal', 500, null, origin);
    }
  });
}

app.http('GetWeeklyRosterSlots', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'roster/slots',
  handler: getWeeklyRosterSlots,
});
