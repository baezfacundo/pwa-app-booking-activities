/**
 * @openapi
 * /auth/logout:
 *   post:
 *     tags: [Authentication]
 *     summary: Log out the current user
 *     description: Revokes the refresh token and clears authentication cookies.
 *     responses:
 *       200:
 *         description: Logged out successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { CosmosDBService } from '../../shared/cosmosDbService';
import { createSuccessResponse, createErrorResponse } from '../../shared/responses';
import { extractRefreshTokenFromCookie, hashRefreshToken, RefreshTokenRecord } from '../../shared/refreshTokenUtils';
import { settings } from '../../shared/settings';

async function logout(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const origin = request.headers.get('origin');
  context.log('POST /api/auth/logout');

  try {
    const cookieHeader = request.headers.get('cookie');
    const token = extractRefreshTokenFromCookie(cookieHeader);

    if (token) {
      const tokenHash = hashRefreshToken(token);
      const container = CosmosDBService.getRefreshTokensContainer();
      try {
        const tokenRecord = await CosmosDBService.getItem<RefreshTokenRecord>(container, tokenHash, tokenHash);
        const revokedRecord = { ...tokenRecord, isRevoked: true };
        await CosmosDBService.replaceItem(container, revokedRecord, tokenHash);
        context.log(`Revoked refresh token for user ${tokenRecord.userId}`);
      } catch {
        context.log('Refresh token not found during logout');
      }
    }

    const isDev = settings.isDevelopment();

    return createSuccessResponse({ message: 'Logged out successfully' }, 200, origin, undefined, [
      { name: 'auth_token', value: '', httpOnly: true, secure: !isDev, sameSite: 'Strict', path: '/', maxAge: 0 },
      { name: 'refresh_token', value: '', httpOnly: true, secure: !isDev, sameSite: 'Strict', path: '/', maxAge: 0 },
    ]);
  } catch (error) {
    context.error('Error during logout:', error);
    return createErrorResponse('Error al cerrar sesión', 500, null, origin);
  }
}

app.http('Logout', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'auth/logout',
  handler: logout,
});
