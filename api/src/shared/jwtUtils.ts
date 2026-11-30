import jwt from 'jsonwebtoken';
import { Cookie } from '@azure/functions';
import { settings, validateJwtSecretKey } from './settings';

export interface JwtPayload {
  user_id: string;
  role: string;
  exp?: number;
  iat?: number;
}

export function generateJwtToken(id: string, role: string): string {
  validateJwtSecretKey(settings.JWT_SECRET_KEY, settings.isDevelopment());
  const payload: Omit<JwtPayload, 'exp' | 'iat'> = { user_id: id, role };
  return jwt.sign(payload, settings.JWT_SECRET_KEY, {
    algorithm: settings.JWT_ALGORITHM as jwt.Algorithm,
    expiresIn: settings.JWT_EXPIRATION_MINUTES * 60,
  });
}

export function verifyJwtToken(token: string): JwtPayload | null {
  try {
    validateJwtSecretKey(settings.JWT_SECRET_KEY, settings.isDevelopment());
    return jwt.verify(token, settings.JWT_SECRET_KEY, {
      algorithms: [settings.JWT_ALGORITHM as jwt.Algorithm],
    }) as JwtPayload;
  } catch {
    return null;
  }
}

export function extractTokenFromCookie(cookieHeader: string | null | undefined): string | null {
  if (!cookieHeader) return null;
  const cookies: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const trimmed = part.trim();
    const idx = trimmed.indexOf('=');
    if (idx > 0) {
      cookies[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
    }
  }
  return cookies['auth_token'] ?? null;
}

export function createCookie(name: string, value: string, maxAge: number, isDevelopment: boolean): Cookie {
  return {
    name,
    value,
    httpOnly: true,
    secure: !isDevelopment,
    sameSite: 'Strict',
    path: '/',
    maxAge,
  };
}
