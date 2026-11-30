/**
 * @openapi
 * /users/login:
 *   post:
 *     tags: [Authentication]
 *     summary: Log in with email and password
 *     description: Authenticates a user and sets HttpOnly cookie tokens on success.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: john.doe@example.com
 *               password:
 *                 type: string
 *                 format: password
 *                 example: "secret123"
 *     responses:
 *       200:
 *         description: Login successful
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
import { CosmosDBService } from '../../shared/cosmosDbService';
import { createSuccessResponse, createErrorResponse } from '../../shared/responses';
import { generateJwtToken, createCookie } from '../../shared/jwtUtils';
import { generateRefreshToken, hashRefreshToken, createRefreshTokenRecord } from '../../shared/refreshTokenUtils';
import { sanitizeString, validateEmail } from '../../shared/validation';
import { settings } from '../../shared/settings';
import bcrypt from 'bcryptjs';

interface UserEmailLookupRecord extends Record<string, unknown> {
  id: string;
  userId: string;
}

function isNotFoundError(error: unknown): boolean {
  return error instanceof Error && /not found|404/i.test(error.message);
}

interface UserRecord extends Record<string, unknown> {
  id: string;
  userId: string;
  username: string;
  passwordHash: string;
  isActive: boolean;
  role: string;
}

async function loginUser(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const origin = request.headers.get('origin');
  context.log('POST /api/users/login');

  let body: Record<string, unknown>;
  try {
    body = await request.json() as Record<string, unknown>;
  } catch {
    return createErrorResponse('Formato JSON inválido', 400, null, origin);
  }

  const email = sanitizeString((body['email'] ?? body['username']) as string, 100).toLowerCase();
  const password = sanitizeString(body['password'] as string, 100);

  if (!email || !password) {
    return createErrorResponse('El correo electrónico y la contraseña son obligatorios', 400, null, origin);
  }

  if (!validateEmail(email)) {
    return createErrorResponse('Se requiere un correo electrónico válido', 400, null, origin);
  }

  try {
    const userEmailLookupContainer = CosmosDBService.getUserEmailLookupContainer();
    let userEmailLookup: UserEmailLookupRecord;
    try {
      userEmailLookup = await CosmosDBService.getItem<UserEmailLookupRecord>(userEmailLookupContainer, email, email);
    } catch (error) {
      if (isNotFoundError(error)) {
        return createErrorResponse('Credenciales inválidas', 401, null, origin);
      }

      throw error;
    }

    const container = CosmosDBService.getUsersContainer();
    let user: UserRecord;
    try {
      user = await CosmosDBService.getItem<UserRecord>(container, userEmailLookup.userId, userEmailLookup.userId);
    } catch (error) {
      if (isNotFoundError(error)) {
        return createErrorResponse('Credenciales inválidas', 401, null, origin);
      }

      throw error;
    }

    if ((user.username ?? user['email']) !== email) {
      return createErrorResponse('Credenciales inválidas', 401, null, origin);
    }

    if (user.isActive === false) {
      return createErrorResponse('La cuenta está desactivada. Por favor, contacte al soporte.', 401, null, origin);
    }

    const passwordValid = await bcrypt.compare(password, user.passwordHash);
    if (!passwordValid) {
      return createErrorResponse('Credenciales inválidas', 401, null, origin);
    }

    const token = generateJwtToken(user.id, user.role ?? 'member');
    const refreshToken = generateRefreshToken();
    const refreshTokenHash = hashRefreshToken(refreshToken);

    const refreshContainer = CosmosDBService.getRefreshTokensContainer();
    const tokenRecord = createRefreshTokenRecord(user.id, refreshTokenHash);
    await CosmosDBService.createItem(refreshContainer, tokenRecord);

    const { passwordHash: _, ...userResponse } = user;

    const isDev = settings.isDevelopment();

    context.log(`Successful login for user ${email}`);

    return createSuccessResponse({ user: userResponse }, 200, origin, undefined, [
      createCookie('auth_token', token, settings.JWT_EXPIRATION_MINUTES * 60, isDev),
      createCookie('refresh_token', refreshToken, settings.REFRESH_TOKEN_EXPIRATION_DAYS * 24 * 60 * 60, isDev),
    ]);
  } catch (error) {
    context.error('Error during login:', error);
    return createErrorResponse('Error al iniciar sesión', 500, null, origin);
  }
}

app.http('LoginUser', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'users/login',
  handler: loginUser,
});
