/**
 * @openapi
 * /users:
 *   post:
 *     tags: [Users]
 *     summary: Create a new user
 *     description: Registers a new user. Admins may also set the role field.
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateUserRequest'
 *     responses:
 *       201:
 *         description: User created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       409:
 *         $ref: '#/components/responses/Conflict'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { CosmosDBService } from '../../shared/cosmosDbService';
import { createSuccessResponse, createErrorResponse } from '../../shared/responses';
import { sanitizeString, validateEmail } from '../../shared/validation';
import { BusinessErrors } from '../../shared/businessErrors';
import { extractTokenFromCookie, verifyJwtToken } from '../../shared/jwtUtils';
import { settings } from '../../shared/settings';
import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcryptjs';

interface UserEmailLookupRecord {
  id: string;
  userId: string;
  createdAt: string;
}

function isNotFoundError(error: unknown): boolean {
  return error instanceof Error && /not found|404/i.test(error.message);
}

function isConflictError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const candidate = error as { statusCode?: number; code?: number | string };
  return candidate.statusCode === 409 || candidate.code === 409 || candidate.code === '409';
}

function resolveCallerRole(request: HttpRequest): string {
  if (settings.shouldBypassAuth()) {
    return 'admin';
  }

  const cookieHeader = request.headers.get('cookie');
  let token = extractTokenFromCookie(cookieHeader);

  if (!token) {
    const authHeader = request.headers.get('authorization');
    if (authHeader?.toLowerCase().startsWith('bearer ')) {
      token = authHeader.slice(7);
    }
  }

  if (!token) {
    return 'public';
  }

  const payload = verifyJwtToken(token);
  return payload?.role ?? 'public';
}

async function createUser(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const origin = request.headers.get('origin');
  context.log('POST /api/users');

  let body: Record<string, unknown>;
  try {
    body = await request.json() as Record<string, unknown>;
  } catch {
    return createErrorResponse('Formato JSON inválido', 400, null, origin);
  }

  const email = sanitizeString((body['email'] ?? body['username']) as string, 100).toLowerCase();
  const password = sanitizeString(body['password'] as string, 100);
  const firstName = sanitizeString(body['firstName'], 50);
  const lastName = sanitizeString(body['lastName'], 50);
  const birthDate = sanitizeString(body['birthDate'], 20);

  // Only admins can set a role other than 'member'
  const callerRole = resolveCallerRole(request);
  let role = 'member';
  if (callerRole === 'admin' && body['role'] !== undefined) {
    const requestedRole = body['role'];
    if (requestedRole !== 'admin' && requestedRole !== 'member') {
      return createErrorResponse('El rol debe ser "admin" o "member"', 400, null, origin);
    }
    role = requestedRole as string;
  }

  const errors: string[] = [];
  if (!email) {
    errors.push('El correo electrónico es obligatorio');
  } else if (!validateEmail(email)) {
    errors.push('Se requiere un correo electrónico válido');
  }
  if (!password) errors.push('La contraseña es obligatoria');
  if (!firstName) errors.push('El nombre es obligatorio');
  if (!lastName) errors.push('El apellido es obligatorio');
  if (errors.length) {
    return createErrorResponse('Error de validación', 400, errors, origin);
  }

  try {
    const userEmailLookupContainer = CosmosDBService.getUserEmailLookupContainer();
    try {
      await CosmosDBService.getItem<UserEmailLookupRecord>(userEmailLookupContainer, email, email);
      return createErrorResponse(BusinessErrors.EMAIL_ALREADY_EXISTS.code, 409, null, origin);
    } catch (error) {
      if (!isNotFoundError(error)) {
        throw error;
      }
    }

    const container = CosmosDBService.getUsersContainer();
    const userId = uuidv4();
    const passwordHash = await bcrypt.hash(password, 10);
    const createdAt = new Date().toISOString();

    const newUser = {
      id: userId,
      userId,
      role,
      username: email,
      email,
      passwordHash,
      firstName,
      lastName,
      ...(birthDate ? { birthDate } : {}),
      avatarUrl: sanitizeString(body['avatarUrl'] ?? '', 500),
      weeklyLimit: typeof body['weeklyLimit'] === 'number' ? body['weeklyLimit'] : 2,
      defaultSchedule: Array.isArray(body['defaultSchedule']) ? body['defaultSchedule'] : [],
      isActive: true,
      createdAt,
    };

    const userEmailLookup: UserEmailLookupRecord = {
      id: email,
      userId,
      createdAt,
    };

    const created = await CosmosDBService.createItem<typeof newUser>(container, newUser);
    try {
      await CosmosDBService.createItem<UserEmailLookupRecord>(userEmailLookupContainer, userEmailLookup);
    } catch (error) {
      await CosmosDBService.deleteItem(container, userId, userId);

      if (isConflictError(error)) {
        return createErrorResponse(BusinessErrors.EMAIL_ALREADY_EXISTS.code, 409, null, origin);
      }

      throw error;
    }

    const { passwordHash: _, ...userResponse } = created as typeof newUser & Record<string, unknown>;

    context.log(`Created user ${userId}`);
    return createSuccessResponse(userResponse, 201, origin);
  } catch (error) {
    context.error('Error creating user:', error);
    return createErrorResponse('Error al crear el usuario', 500, null, origin);
  }
}

app.http('CreateUser', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'users',
  handler: createUser,
});
