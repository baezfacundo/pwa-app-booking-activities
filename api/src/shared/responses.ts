import { Cookie, HttpResponseInit } from '@azure/functions';
import { getCorsHeaders } from './cors';
import { settings } from './settings';

export function createSuccessResponse(
  data: unknown,
  statusCode = 200,
  origin?: string | null,
  headers?: Record<string, string>,
  cookies?: Cookie[]
): HttpResponseInit {
  const responseData = {
    data,
    timestamp: new Date().toISOString(),
    version: settings.API_VERSION,
  };

  return {
    status: statusCode,
    headers: { ...getCorsHeaders(origin), ...headers },
    cookies,
    body: JSON.stringify(responseData),
  };
}

export function createErrorResponse(
  error: string,
  statusCode = 400,
  details?: unknown,
  origin?: string | null
): HttpResponseInit {
  const responseData: Record<string, unknown> = {
    error,
    timestamp: new Date().toISOString(),
  };
  if (details !== undefined && details !== null) {
    responseData['details'] = details;
  }

  return {
    status: statusCode,
    headers: getCorsHeaders(origin),
    body: JSON.stringify(responseData),
  };
}
