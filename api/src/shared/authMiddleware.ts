import { HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { verifyJwtToken, extractTokenFromCookie, JwtPayload } from './jwtUtils';
import { createErrorResponse } from './responses';
import { settings } from './settings';

type AuthHandler = (
  request: HttpRequest,
  context: InvocationContext,
  userInfo: JwtPayload
) => Promise<HttpResponseInit>;

const authBypassUser: JwtPayload = {
  user_id: 'local-dev-user',
  role: 'admin',
};

export async function requireAuth(
  request: HttpRequest,
  context: InvocationContext,
  handler: AuthHandler
): Promise<HttpResponseInit> {
  const origin = request.headers.get('origin');

  if (settings.shouldBypassAuth()) {
    context.warn('Authentication bypass is enabled because AUTH_ENABLED is false in development.');
    return handler(request, context, authBypassUser);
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
    return createErrorResponse('Autenticación requerida', 401, 'Credenciales de autenticación ausentes o inválidas', origin);
  }

  const payload = verifyJwtToken(token);
  if (!payload) {
    return createErrorResponse('Token inválido o expirado', 401, 'Por favor, inicia sesión nuevamente', origin);
  }

  return handler(request, context, payload);
}
