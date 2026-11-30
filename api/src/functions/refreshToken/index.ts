/**
 * @openapi
 * /auth/refresh:
 *   post:
 *     tags: [Authentication]
 *     summary: Refresh authentication tokens
 *     description: Exchanges a valid refresh token cookie for a new access/refresh token pair.
 *     responses:
 *       200:
 *         description: Tokens refreshed successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { CosmosDBService } from '../../shared/cosmosDbService';
import { createSuccessResponse, createErrorResponse } from '../../shared/responses';
import { generateJwtToken, createCookie } from '../../shared/jwtUtils';
import {
  generateRefreshToken,
  hashRefreshToken,
  extractRefreshTokenFromCookie,
  createRefreshTokenRecord,
  isTokenValid,
  RefreshTokenRecord,
} from '../../shared/refreshTokenUtils';
import { settings } from '../../shared/settings';

interface UserRecord extends Record<string, unknown> {
  id: string;
  role: string;
  isActive: boolean;
}

async function refreshToken(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const origin = request.headers.get('origin');
  context.log('POST /api/auth/refresh');

  try {
    const cookieHeader = request.headers.get('cookie');
    const token = extractRefreshTokenFromCookie(cookieHeader);

    if (!token) {
      return createErrorResponse('Se requiere el token de actualización', 401, 'Por favor, inicia sesión nuevamente', origin);
    }

    const tokenHash = hashRefreshToken(token);
    const container = CosmosDBService.getRefreshTokensContainer();

    let tokenRecord: RefreshTokenRecord;
    try {
      tokenRecord = await CosmosDBService.getItem<RefreshTokenRecord>(container, tokenHash, tokenHash);
    } catch {
      return createErrorResponse('Token de actualización inválido', 401, 'Por favor, inicia sesión nuevamente', origin);
    }

    if (!isTokenValid(tokenRecord)) {
      return createErrorResponse('Token de actualización inválido o expirado', 401, 'Por favor, inicia sesión nuevamente', origin);
    }

    const usersContainer = CosmosDBService.getUsersContainer();
    let user: UserRecord;
    try {
      user = await CosmosDBService.getItem<UserRecord>(usersContainer, tokenRecord.userId, tokenRecord.userId);
    } catch {
      return createErrorResponse('Usuario no encontrado', 401, 'Por favor, inicia sesión nuevamente', origin);
    }

    if (user.isActive === false) {
      return createErrorResponse('La cuenta está desactivada', 401, 'Por favor, contacte al soporte', origin);
    }

    // Revoke old token
    const revokedRecord = { ...tokenRecord, isRevoked: true };
    await CosmosDBService.replaceItem(container, revokedRecord, tokenHash);

    // Generate new tokens
    const newAccessToken = generateJwtToken(user.id, user.role ?? 'member');
    const newRefreshToken = generateRefreshToken();
    const newRefreshTokenHash = hashRefreshToken(newRefreshToken);

    const newTokenRecord = createRefreshTokenRecord(tokenRecord.userId, newRefreshTokenHash);
    await CosmosDBService.createItem(container, newTokenRecord);

    const isDev = settings.isDevelopment();

    context.log(`Refreshed tokens for user ${tokenRecord.userId}`);

    return createSuccessResponse({ message: 'Token refreshed successfully' }, 200, origin, undefined, [
      createCookie('auth_token', newAccessToken, settings.JWT_EXPIRATION_MINUTES * 60, isDev),
      createCookie('refresh_token', newRefreshToken, settings.REFRESH_TOKEN_EXPIRATION_DAYS * 24 * 60 * 60, isDev),
    ]);
  } catch (error) {
    context.error('Error refreshing token:', error);
    return createErrorResponse('Error al renovar el token', 500, 'Por favor, intenta iniciar sesión nuevamente', origin);
  }
}

app.http('RefreshToken', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'auth/refresh',
  handler: refreshToken,
});
